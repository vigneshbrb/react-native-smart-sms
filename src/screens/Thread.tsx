import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Alert, KeyboardAvoidingView, StyleSheet, TextInput, ToastAndroid, View} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {Appbar, IconButton} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import NativeSmsRole from '../native/NativeSmsRole';
import {api, messageKey, useLive} from '../data/api';
import {CATEGORY_LABEL, type Category, type Message, type Thread} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {MessageBubble} from '../components/MessageBubble';
import {Icon, ic} from '../components/Icon';
import {Pill} from '../components/Pill';
import {BarAction} from '../components/BarAction';
import {CategoryTag} from '../components/CategoryTag';
import {contextChips, isMachineSender} from '../util/format';
import {SelectionBar} from '../components/SelectionBar';
import {deleteTitle, plural, useSelection} from '../util/selection';

type Params = {threadId: number; address: string; name: string; query?: string; category?: Category | null};
type Props = {route: {params: Params}; navigation: {goBack: () => void}};

export function ThreadScreen({route, navigation}: Props) {
  const {threadId, address, query} = route.params;
  // A notification or search hit carries one system thread; the conversation may merge several sender IDs.
  const [conv, setConv] = useState<Thread | null>(null);
  const name = conv?.name ?? route.params.name;
  const category = conv ? conv.category : route.params.category;
  const senders = conv?.senders ?? [address];
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [limit, setLimit] = useState(100);
  const [replies, setReplies] = useState<string[]>([]);
  const isDefault = NativeSmsRole.isDefaultSmsApp();
  const machine = isMachineSender(address);
  const sel = useSelection<string>();
  const deleted = useRef(false);

  // Machine senders can be a group whose new messages arrive in another member thread, so refresh on every change.
  const msgs = useLive(() => api.messages(threadId, 0, limit), [] as Message[], machine ? undefined : threadId);
  useEffect(() => {
    let alive = true;
    api.conversation(threadId).then(c => alive && c && setConv(c)).catch(() => {});
    return () => { alive = false; };
  }, [threadId, msgs.data]);
  useEffect(() => msgs.refresh(), [limit]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = msgs.data[0];
  // Opening the thread (and every new incoming message while open) marks it read.
  useEffect(() => {
    api.cancelNotifications(threadId);
    if (isDefault && msgs.data.some(m => !m.read)) api.markRead(threadId).catch(() => {});
  }, [threadId, isDefault, msgs.data]);

  // Smart replies refresh whenever the latest message changes.
  useEffect(() => {
    let alive = true;
    if (last && last.type === 1 && !last.otp) api.smartReplies(threadId).then(r => alive && setReplies(r)).catch(() => setReplies([]));
    else setReplies([]);
    return () => { alive = false; };
  }, [threadId, last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const chips = useMemo(() => contextChips(last), [last]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    setReplies([]);
    try {
      await api.send(address, body);
    } catch {
      ToastAndroid.show('Could not send', ToastAndroid.SHORT);
      setText(body);
    }
  };

  // After a bulk delete leaves the conversation empty, go back to the list (spec).
  useEffect(() => {
    if (deleted.current && !msgs.loading && msgs.data.length === 0) navigation.goBack();
  }, [msgs.data, msgs.loading, navigation]);

  const selectAll = () => api.messageKeys(threadId).then(keys => sel.set(keys)).catch(() => {});

  const deleteSelected = () => {
    const keys = [...sel.selected];
    Alert.alert(deleteTitle(keys.length, 'message'), undefined, [
      {text: 'Cancel', style: 'cancel'}, // keeps the selection
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleted.current = true;
          api.deleteMessages(keys)
            .then(n => { sel.clear(); ToastAndroid.show(`${plural(n, 'message')} deleted`, ToastAndroid.SHORT); })
            .catch(() => { deleted.current = false; ToastAndroid.show('Could not delete', ToastAndroid.SHORT); });
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView style={[styles.flex, {backgroundColor: scheme.background}]} behavior="padding">
      {sel.active ? (
        <SelectionBar count={sel.selected.size} onClose={sel.clear} actions={[
          {icon: 'selectAll', label: 'Select all', onPress: selectAll},
          {icon: 'delete', label: 'Delete', onPress: deleteSelected, disabled: !isDefault},
        ]} />
      ) : (
        <Appbar.Header statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
          <BarAction icon="back" label="Back" onPress={navigation.goBack} />
          <Appbar.Content title={name} titleStyle={TYPE.titleLarge}
            subtitle={senders.length > 1 ? senders.join(', ') : name !== address ? address : undefined}
            titleMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            accessibilityLabel={`${name}${senders.length > 1 ? `, ${senders.length} senders: ${senders.join(', ')}` : ''}${category ? `, ${CATEGORY_LABEL[category]}` : ''}`} />
          {category ? <View style={styles.headerTag}><CategoryTag category={category} testID="thread-category" /></View> : null}
        </Appbar.Header>
      )}

      <FlashList
        data={msgs.data}
        inverted
        keyExtractor={messageKey}
        extraData={[sel.selected, senders.length]}
        onEndReached={() => msgs.data.length >= limit && setLimit(limit + 100)}
        contentContainerStyle={styles.list}
        renderItem={({item}) => (
          <MessageBubble message={item} query={query} showSender={senders.length > 1} selecting={sel.active} selected={sel.selected.has(messageKey(item))}
            onPress={() => sel.toggle(messageKey(item))} onLongPress={() => sel.toggle(messageKey(item))}
            onRetry={() => api.retry(item.id).catch(() => ToastAndroid.show('Retry failed', ToastAndroid.SHORT))} />
        )}
      />

      {(chips.length > 0 || replies.length > 0) && (
        <View style={[styles.chips, machine && {paddingBottom: insets.bottom + SPACE.sm}]} accessibilityLabel="Suggestions">
          {chips.map(c => (
            <Pill key={c.label} label={c.label} icon={size => <Icon name="copy" size={size} color={scheme.onSurfaceVariant} />}
              onPress={() => { api.copyOtp(c.code); ToastAndroid.show('OTP copied', ToastAndroid.SHORT); }} />
          ))}
          {replies.map(r => (
            // Tap fills the compose box for review; it is never sent automatically.
            <Pill key={r} label={r} onPress={() => setText(r)} accessibilityHint="Puts this reply in the message box" />
          ))}
        </View>
      )}

      {machine ? null : (
        <View style={[styles.compose, {paddingBottom: insets.bottom + 8}]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={isDefault ? 'Text message' : 'Set Smart SMS as default to send'}
            placeholderTextColor={scheme.onSurfaceVariant}
            editable={isDefault}
            multiline
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            accessibilityLabel="Message"
            style={[TYPE.bodyLarge, styles.input, {backgroundColor: scheme.surfaceContainerHigh, color: scheme.onSurface}]}
          />
          <IconButton icon={ic('send')} mode="contained" size={24} disabled={!isDefault || !text.trim()} onPress={send}
            containerColor={scheme.primary} iconColor={scheme.onPrimary} accessibilityLabel="Send" style={styles.send} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  list: {paddingVertical: 8},
  headerTag: {marginRight: SPACE.md},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, paddingHorizontal: SPACE.md, paddingVertical: SPACE.xs},
  compose: {flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8, paddingTop: 4, gap: 4},
  send: {width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2},
  input: {flex: 1, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, minHeight: MIN_TOUCH, maxHeight: 160},
});
