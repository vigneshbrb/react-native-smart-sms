import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Alert, KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, Text, TextInput, ToastAndroid, View, type TextInputInstance} from 'react-native';
import {FlashList, type FlashListRef} from '@shopify/flash-list';
import {Appbar, Button, Dialog, IconButton, Menu, Portal} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import NativeSmsRole from '../native/NativeSmsRole';
import {api, messageKey, useLive} from '../data/api';
import {CATEGORY_LABEL, type Category, type Message, type Thread} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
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
import {useOtpFresh} from '../util/otp';
import {UndoSnackbar} from '../components/UndoSnackbar';
import {callNumber, canCall} from '../util/call';
import {NO_FONT_CAP, useIconSize, useLargeText} from '../theme/scale';
import {activeSwipes, useGestures} from '../util/gestures';
import {Launch, SendEntrance, useLaunch} from '../components/SendMotion';
import {useSendTracker} from '../util/sendStatus';
import {SimNote, SimSelector} from '../components/SimSelector';
import {useSims} from '../util/sims';
import {createPinch, DEFAULT_ZOOM, saveZoom, stepZoom, useZoom, ZOOM_STEPS, zoomLabel} from '../util/zoom';
import {groupSimilar, threadRows, withDaySummaries, type Grouped, type Row} from '../util/similar';
import {CollapsedGroup, GroupedMessage, SimilarToggle} from '../components/SimilarGroup';
import {analyzeTxns, type TxnNote} from '../util/money';
import {DaySummary, TxnFlags} from '../components/TxnNotes';

type Params = {threadId: number; address: string; name: string; query?: string; category?: Category | null};
type Props = {route: {params: Params}; navigation: {goBack: () => void; navigate: (screen: string, params?: object) => void}};

const fullDate = (ts: number) =>
  new Date(ts).toLocaleString(undefined, {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'});

export function ThreadScreen({route, navigation}: Props) {
  const {threadId, query} = route.params;
  // A notification or search hit carries one system thread; the conversation may merge several sender IDs.
  const [conv, setConv] = useState<Thread | null>(null);
  // The route comes from a link any app can send, so the number to reply to and call is the conversation's own.
  const address = conv?.address ?? route.params.address;
  const name = conv?.name ?? route.params.name;
  const category = conv ? conv.category : route.params.category;
  const senders = conv?.senders ?? [address];
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const iconSize = useIconSize();
  const large = useLargeText();
  const [text, setText] = useState('');
  const [limit, setLimit] = useState(100);
  const [replies, setReplies] = useState<string[]>([]);
  const isDefault = NativeSmsRole.isDefaultSmsApp();
  const machine = isMachineSender(address);
  const sel = useSelection<string>();
  const {bubble: bubbleSwipe} = activeSwipes(useGestures());
  const deleted = useRef(false);
  const undoable = useDeferredDelete<string>();
  const [replyTo, setReplyTo] = useState<Message>();
  const [details, setDetails] = useState<Message>();
  const input = useRef<TextInputInstance>(null);
  const zoom = useZoom();
  const pinch = useRef(createPinch()).current;
  const [zoomMenu, setZoomMenu] = useState(false);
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
  // Runs of similar machine alerts (or identical personal ones) collapse into one card; a search hit opens them all.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const groups = useMemo<Grouped[]>(
    () => (query ? shown.map(message => ({kind: 'message', message})) : groupSimilar(shown, machine)),
    [shown, machine, query],
  );
  // Bank alerts: every transaction stays visible; repeats, possible duplicates and reversals are flagged instead.
  const notes = useMemo<ReadonlyMap<string, TxnNote>>(() => (machine ? analyzeTxns(shown, messageKey) : new Map()), [shown, machine]);
  const rows = useMemo(() => withDaySummaries(threadRows(groups, expanded, messageKey), notes), [groups, expanded, notes]);
  const listRef = useRef<FlashListRef<Row>>(null);
  const jumpTo = useCallback((key: string) => {
    const index = rows.findIndex(r => r.key === key);
    if (index >= 0) listRef.current?.scrollToIndex({index, animated: true, viewPosition: 0.5});
  }, [rows]);
  const setGroupOpen = useCallback((group: Message[], open: boolean) => setExpanded(prev => {
    const next = new Set(prev);
    for (const m of group) {
      if (open) next.add(messageKey(m));
      else next.delete(messageKey(m));
    }
    return next;
  }), []);
  useEffect(() => msgs.refresh(), [limit]); // eslint-disable-line react-hooks/exhaustive-deps

  const sim = useSims(threadId, address, msgs.data);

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

  const otpFresh = useOtpFresh(last?.otp ? last.date : undefined);
  const chips = useMemo(() => contextChips(otpFresh ? last : undefined), [last, otpFresh]); // no "Copy code" once expired

  const send = async () => {
    const typed = text.trim();
    if (!typed || sim.blocked) return;
    launch.play();
    const quoted = replyTo;
    setText('');
    setReplies([]);
    setReplyTo(undefined);
    try {
      await api.send(address, quoteReply(quoted?.body, typed), sim.subId);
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
            accessibilityLabel={`${name}${senders.length > 1 ? `, ${senders.length} senders: ${senders.join(', ')}` : ''}${category ? `, ${CATEGORY_LABEL[category]}` : ''}`} />
          {canCall(address, senders) ? (
            <BarAction icon="phone" label={`Call ${name}`} onPress={() => callNumber(address)} testID="thread-call" />
          ) : null}
          <Menu visible={zoomMenu} onDismiss={() => setZoomMenu(false)}
            anchor={<BarAction icon="more" label="Text size" onPress={() => setZoomMenu(true)} testID="thread-zoom-menu" />}>
            <Menu.Item title={`Zoom in (${zoomLabel(zoom)})`} disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]} testID="zoom-in"
              titleMaxFontSizeMultiplier={NO_FONT_CAP} onPress={() => saveZoom(stepZoom(zoom, 1))} />
            <Menu.Item title="Zoom out" disabled={zoom <= ZOOM_STEPS[0]} testID="zoom-out"
              titleMaxFontSizeMultiplier={NO_FONT_CAP} onPress={() => saveZoom(stepZoom(zoom, -1))} />
            <Menu.Item title="Reset zoom" disabled={zoom === DEFAULT_ZOOM} testID="zoom-reset"
              titleMaxFontSizeMultiplier={NO_FONT_CAP} onPress={() => { setZoomMenu(false); saveZoom(DEFAULT_ZOOM); }} />
          </Menu>
          {category && !large ? <View style={styles.headerTag}><CategoryTag category={category} testID="thread-category" /></View> : null}
        </Appbar.Header>
      )}
      {/* At large text the tag would squeeze the name to a few letters, so it sits under the bar. */}
      {category && large && !sel.active ? <View style={styles.belowBar}><CategoryTag category={category} testID="thread-category" /></View> : null}

      <View style={styles.flex} {...pinch.panHandlers}>
      <FlashList
        ref={listRef}
        data={rows}
        inverted
        keyExtractor={(r: Row) => r.key}
        getItemType={(r: Row) => r.kind}
        extraData={[sel.selected, senders.length, bubbleSwipe, latestKey, sim.sims, zoom, notes]}
        onEndReached={() => msgs.data.length >= limit && setLimit(limit + 100)}
        contentContainerStyle={styles.list}
        renderItem={({item: row}) => {
          if (row.kind === 'summary') return <DaySummary day={row.day} text={row.text} testID={`summary-${row.key}`} />;
          if (row.kind === 'expanded') {
            return <SimilarToggle hidden={row.messages.length - 1} expanded onPress={() => setGroupOpen(row.messages, false)} testID={`similar-${row.key}`} />;
          }
          const item = row.kind === 'message' ? row.message : row.messages[0];
          const bubble = (
            <SendEntrance id={messageKey(item)} enter={tracker.isFresh(messageKey(item))} onEnter={tracker.entered}>
            <MessageBubble message={item} latest={messageKey(item) === latestKey} sim={sim.dual ? sim.sims.find(s => s.subId === item.subId) : undefined} query={query} showSender={senders.length > 1} zoom={zoom} selecting={sel.active} selected={sel.selected.has(messageKey(item))}
              onPress={() => sel.toggle(messageKey(item))} onLongPress={() => longPress(messageKey(item))}
              onReply={canReply ? () => reply(item) : undefined}
              swipeRight={bubbleSwipe}
              onCopy={() => copy([item])}
              onDelete={isDefault ? () => deleteKeys([messageKey(item)]) : undefined}
              onRetry={() => api.retry(item.id).catch(() => ToastAndroid.show('Retry failed', ToastAndroid.SHORT))} />
            </SendEntrance>
          );
          const note = row.kind === 'message' ? notes.get(row.key) : undefined;
          if (note) return <>{bubble}<TxnFlags note={note} onJump={jumpTo} testID={`txn-${item.id}`} /></>;
          if (row.kind === 'collapsed') {
            return <CollapsedGroup count={row.messages.length} onExpand={() => setGroupOpen(row.messages, true)} testID={`similar-${row.key}`}>{bubble}</CollapsedGroup>;
          }
          return row.grouped ? <GroupedMessage>{bubble}</GroupedMessage> : bubble;
        }}
      />
      </View>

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

      {/* No compose box or suggestions (e.g. an expired OTP): keep the last message above the navigation bar. */}
      {machine && chips.length === 0 && replies.length === 0 && <View style={{height: insets.bottom}} />}

      {replyTo && !machine && (
        <View style={[styles.reply, {backgroundColor: scheme.surfaceContainer, borderLeftColor: scheme.primary}]} testID="reply-preview"
          accessibilityLabel={`Replying to ${replyTo.type === 1 ? name : 'yourself'}: ${replySnippet(replyTo.body)}. The quote is sent with your message.`}>
          <Icon name="reply" size={iconSize(20)} color={scheme.primary} />
          <View style={styles.flex}>
            <Text style={[TYPE.labelMedium, {color: scheme.primary}]}>
              Replying to {replyTo.type === 1 ? name : 'you'}
            </Text>
            <Text numberOfLines={1} style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]}>
              {replySnippet(replyTo.body, 80)}
            </Text>
          </View>
          <IconButton icon={ic('close')} size={20} onPress={() => setReplyTo(undefined)} accessibilityLabel="Cancel reply"
            iconColor={scheme.onSurfaceVariant} style={styles.send} testID="reply-cancel" />
        </View>
      )}

      {machine ? null : <SimNote choice={sim} />}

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
            accessibilityLabel="Message"
            style={[TYPE.bodyLarge, styles.input, {backgroundColor: scheme.surfaceContainerHigh, color: scheme.onSurface}]}
          />
          <SimSelector choice={sim} />
          <Launch style={launch.style}>
          <IconButton icon={ic('send')} mode="contained" size={24} disabled={!isDefault || !text.trim() || sim.blocked} onPress={send}
            containerColor={scheme.primary} iconColor={scheme.onPrimary} accessibilityLabel={sim.sendLabel} style={styles.send} />
          </Launch>
        </View>
      )}
      <UndoSnackbar visible={undoable.visible} label={undoable.label} onUndo={undoable.undo} onDismiss={undoable.flush}
        bottom={machine ? insets.bottom : 0} />

      <Portal>
        <Dialog visible={!!details} onDismiss={() => setDetails(undefined)} style={styles.dialog} testID="details-dialog">
          <Dialog.Title>Message details</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={styles.details}>
            {details && messageDetails(details, name, fullDate).map(d => (
              <View key={d.label} accessible accessibilityLabel={`${d.label}: ${d.value}`}>
                <Text style={[TYPE.labelMedium, {color: scheme.onSurfaceVariant}]}>{d.label}</Text>
                <Text style={[TYPE.bodyLarge, {color: scheme.onSurface}]} selectable>{d.value}</Text>
              </View>
            ))}
            </ScrollView>
          </Dialog.ScrollArea>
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
  belowBar: {paddingHorizontal: SPACE.lg, paddingBottom: SPACE.xs},
  dialog: {maxHeight: '85%'},
  details: {gap: SPACE.md, paddingVertical: SPACE.md},
  dialogBtn: {minHeight: MIN_TOUCH},
  input: {flex: 1, borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, minHeight: MIN_TOUCH, maxHeight: 160},
});
