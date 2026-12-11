import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Alert, KeyboardAvoidingView, Platform, Share, StyleSheet, Text, TextInput, ToastAndroid, View, type TextInputInstance} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {Appbar, Button, Dialog, IconButton, Portal} from 'react-native-paper';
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
import {deleteTitle, plural, useDeferredDelete, useSelection} from '../util/selection';
import {joinBodies, messageDetails, quoteReply, replySnippet, selectedInOrder} from '../util/messages';
import {haptic} from '../util/haptics';
import {UndoSnackbar} from '../components/UndoSnackbar';
import {Launch, SendEntrance, useLaunch} from '../components/SendMotion';
import {useSendTracker} from '../util/sendStatus';

type Params = {threadId: number; address: string; name: string; query?: string; category?: Category | null};
type Props = {route: {params: Params}; navigation: {goBack: () => void; navigate: (screen: string, params?: object) => void}};

const fullDate = (ts: number) =>
  new Date(ts).toLocaleString(undefined, {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'});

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
  const undoable = useDeferredDelete<string>();
  const [replyTo, setReplyTo] = useState<Message>();
  const [details, setDetails] = useState<Message>();
  const input = useRef<TextInputInstance>(null);
  const canReply = !machine && isDefault;

  // Machine senders can be a group whose new messages arrive in another member thread, so refresh on every change.
  const msgs = useLive(() => api.messages(threadId, 0, limit), [] as Message[], machine ? undefined : threadId);
  useEffect(() => {
    let alive = true;
    api.conversation(threadId).then(c => alive && c && setConv(c)).catch(() => {});
    return () => { alive = false; };
  }, [threadId, msgs.data]);
  const shown = useMemo(
    () => (undoable.pending.size ? msgs.data.filter(m => !undoable.pending.has(messageKey(m))) : msgs.data),
    [msgs.data, undoable.pending],
  );
  useEffect(() => msgs.refresh(), [limit]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = msgs.data[0];
  const tracker = useSendTracker(msgs.data, msgs.loading);
  const launch = useLaunch();
  const newestMine = shown.find(m => m.type !== 1);
  const latestKey = newestMine && messageKey(newestMine);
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
    const typed = text.trim();
    if (!typed) return;
    launch.play();
    const quoted = replyTo;
    setText('');
    setReplies([]);
    setReplyTo(undefined);
    try {
      await api.send(address, quoteReply(quoted?.body, typed));
    } catch {
      ToastAndroid.show('Could not send', ToastAndroid.SHORT);
      setText(typed);
      setReplyTo(quoted);
    }
  };

  const reply = useCallback((m: Message) => {
    sel.clear();
    setReplyTo(m);
    input.current?.focus();
  }, [sel]);

  // After a bulk delete leaves the conversation empty, go back to the list (spec).
  useEffect(() => {
    if (deleted.current && !msgs.loading && msgs.data.length === 0) navigation.goBack();
  }, [msgs.data, msgs.loading, navigation]);

  const selectAll = () => api.messageKeys(threadId).then(keys => sel.set(keys)).catch(() => {});

  // Hold to select: the first long press enters selection mode with a haptic tick.
  const longPress = useCallback((key: string) => {
    if (!sel.active) haptic('longPress');
    sel.toggle(key);
  }, [sel]);

  // Copy / Share / Forward work on the loaded messages; "Select all" can include older, not yet loaded ones.
  const chosen = () => selectedInOrder(msgs.data, sel.selected, messageKey);

  const copy = (list: Message[]) => {
    const t = joinBodies(list);
    if (!t) return;
    NativeSmsRole.copyText(t);
    if (Number(Platform.Version) < 33) ToastAndroid.show(list.length > 1 ? 'Messages copied' : 'Message copied', ToastAndroid.SHORT); // 13+ shows its own
    sel.clear();
  };
  const share = () => {
    const t = joinBodies(chosen());
    if (t) Share.share({message: t}).catch(() => {});
  };
  const forward = () => {
    const t = joinBodies(chosen());
    sel.clear();
    navigation.navigate('Compose', {body: t});
  };
  const showDetails = () => {
    const [m] = chosen();
    if (m) setDetails(m);
  };

  const deleteKeys = (keys: string[]) => {
    Alert.alert(deleteTitle(keys.length, 'message'), undefined, [
      {text: 'Cancel', style: 'cancel'}, // keeps the selection
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          sel.clear();
          if (replyTo && keys.includes(messageKey(replyTo))) setReplyTo(undefined);
          // Hidden now, deleted from the phone when the Undo window closes.
          undoable.schedule(keys, `${plural(keys.length, 'message')} deleted`, ks => {
            deleted.current = true;
            api.deleteMessages(ks).catch(() => { deleted.current = false; ToastAndroid.show('Could not delete', ToastAndroid.SHORT); });
          });
        },
      },
    ]);
  };
  const deleteSelected = () => deleteKeys([...sel.selected]);
  const single = sel.selected.size === 1;

  return (
    <KeyboardAvoidingView style={[styles.flex, {backgroundColor: scheme.background}]} behavior="padding">
      {sel.active ? (
        <SelectionBar count={sel.selected.size} onClose={sel.clear} actions={[
          {icon: 'copy', label: 'Copy text', onPress: () => copy(chosen())},
          {icon: 'share', label: 'Share', onPress: share},
          {icon: 'delete', label: 'Delete', onPress: deleteSelected, disabled: !isDefault},
        ]} overflow={[
          {icon: 'selectAll', label: 'Select all', onPress: selectAll},
          {icon: 'forward', label: 'Forward', onPress: forward},
          {icon: 'info', label: 'Message details', onPress: showDetails, disabled: !single},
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
        data={shown}
        inverted
        keyExtractor={messageKey}
        extraData={[sel.selected, senders.length, latestKey]}
        onEndReached={() => msgs.data.length >= limit && setLimit(limit + 100)}
        contentContainerStyle={styles.list}
        renderItem={({item}) => (
          <SendEntrance id={messageKey(item)} enter={tracker.isFresh(messageKey(item))} onEnter={tracker.entered}>
          <MessageBubble message={item} latest={messageKey(item) === latestKey} query={query} showSender={senders.length > 1} selecting={sel.active} selected={sel.selected.has(messageKey(item))}
            onPress={() => sel.toggle(messageKey(item))} onLongPress={() => longPress(messageKey(item))}
            onReply={canReply ? () => reply(item) : undefined}
            onCopy={() => copy([item])}
            onDelete={isDefault ? () => deleteKeys([messageKey(item)]) : undefined}
            onRetry={() => api.retry(item.id).catch(() => ToastAndroid.show('Retry failed', ToastAndroid.SHORT))} />
          </SendEntrance>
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

      {replyTo && !machine && (
        <View style={[styles.reply, {backgroundColor: scheme.surfaceContainer, borderLeftColor: scheme.primary}]} testID="reply-preview"
          accessibilityLabel={`Replying to ${replyTo.type === 1 ? name : 'yourself'}: ${replySnippet(replyTo.body)}. The quote is sent with your message.`}>
          <Icon name="reply" size={20} color={scheme.primary} />
          <View style={styles.flex}>
            <Text style={[TYPE.labelMedium, {color: scheme.primary}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
              Replying to {replyTo.type === 1 ? name : 'you'}
            </Text>
            <Text numberOfLines={1} style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
              {replySnippet(replyTo.body, 80)}
            </Text>
          </View>
          <IconButton icon={ic('close')} size={20} onPress={() => setReplyTo(undefined)} accessibilityLabel="Cancel reply"
            iconColor={scheme.onSurfaceVariant} style={styles.send} testID="reply-cancel" />
        </View>
      )}

      {machine ? null : (
        <View style={[styles.compose, {paddingBottom: insets.bottom + 8}]}>
          <TextInput
            ref={input}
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
          <Launch style={launch.style}>
          <IconButton icon={ic('send')} mode="contained" size={24} disabled={!isDefault || !text.trim()} onPress={send}
            containerColor={scheme.primary} iconColor={scheme.onPrimary} accessibilityLabel="Send" style={styles.send} />
          </Launch>
        </View>
      )}
      <UndoSnackbar visible={undoable.visible} label={undoable.label} onUndo={undoable.undo} onDismiss={undoable.flush}
        bottom={machine ? insets.bottom : 0} />

      <Portal>
        <Dialog visible={!!details} onDismiss={() => setDetails(undefined)} testID="details-dialog">
          <Dialog.Title>Message details</Dialog.Title>
          <Dialog.Content style={styles.details}>
            {details && messageDetails(details, name, fullDate).map(d => (
              <View key={d.label} accessible accessibilityLabel={`${d.label}: ${d.value}`}>
                <Text style={[TYPE.labelMedium, {color: scheme.onSurfaceVariant}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{d.label}</Text>
                <Text style={[TYPE.bodyLarge, {color: scheme.onSurface}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} selectable>{d.value}</Text>
              </View>
            ))}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => { setDetails(undefined); sel.clear(); }} contentStyle={styles.dialogBtn}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  reply: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, marginHorizontal: SPACE.sm, marginTop: SPACE.xs, paddingLeft: SPACE.md,
    borderLeftWidth: 4, borderRadius: 12, minHeight: MIN_TOUCH},
  details: {gap: SPACE.md},
  dialogBtn: {minHeight: MIN_TOUCH},
  input: {flex: 1, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, minHeight: MIN_TOUCH, maxHeight: 160},
});
