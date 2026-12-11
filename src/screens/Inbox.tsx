import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Alert, AppState, PermissionsAndroid, ScrollView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {Appbar, Button, Dialog, FAB, List, Menu, Portal, ProgressBar} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import NativeSmsRole from '../native/NativeSmsRole';
import {api, useClassifyProgress, useLive} from '../data/api';
import {CATEGORY_FILTERS, CATEGORY_HINT, CATEGORY_LABEL, type Category, type CategoryCount, type CategoryFilter, type Thread} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {CATEGORY_ICON, SPACE, TYPE} from '../theme/tokens';
import {ConversationRow} from '../components/ConversationRow';
import {CategoryChips} from '../components/CategoryChips';
import {LimitedBanner} from '../components/Banner';
import {Icon, ic} from '../components/Icon';
import {BarAction} from '../components/BarAction';
import {EmptyState} from '../components/EmptyState';
import {SelectionBar} from '../components/SelectionBar';
import {deleteTitle, plural, useDeferredDelete, useSelection} from '../util/selection';
import {UndoSnackbar} from '../components/UndoSnackbar';
import {haptic} from '../util/haptics';
import {callNumber, canCall} from '../util/call';
import {NO_FONT_CAP} from '../theme/scale';
import {activeSwipes, useGestures} from '../util/gestures';

type Nav = {navigate: (screen: string, params?: object) => void};
const PAGE = 50;

/** Empty-state title per tab; the body says what belongs there, so an empty tab still explains it. */
const EMPTY_TITLE: Record<CategoryFilter, string> = {
  ALL: 'No messages yet', PERSONAL: 'No personal messages', OTP: 'No OTPs', TRANSACTIONS: 'No transactions',
  UPDATES: 'No updates', PROMOTIONS: 'No promotions', SPAM: 'No spam',
};

export function Inbox({navigation}: {navigation: Nav}) {
  const {scheme, tones} = useScheme();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<CategoryFilter>('ALL'); // spec: All is default
  const [limit, setLimit] = useState(PAGE);
  const [perm, setPerm] = useState({role: true, notif: true, contacts: true});
  const [menuOpen, setMenuOpen] = useState(false);
  const sel = useSelection<number>();
  const {left: swipeLeft, right: swipeRight} = activeSwipes(useGestures());
  const rowData = useMemo(() => [sel.selected, swipeLeft, swipeRight], [sel.selected, swipeLeft, swipeRight]);
  const progress = useClassifyProgress();

  const checkPerms = useCallback(async () => {
    setPerm({
      role: NativeSmsRole.isDefaultSmsApp(),
      notif: NativeSmsRole.notificationsEnabled(),
      contacts: await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS),
    });
  }, []);

  useEffect(() => {
    checkPerms();
    const sub = AppState.addEventListener('change', s => s === 'active' && checkPerms());
    return () => sub.remove();
  }, [checkPerms]);

  useEffect(() => {
    if (perm.role) api.startBackfill();
  }, [perm.role]);

  const threads = useLive(() => api.threads(0, limit, filter), [] as Thread[]);
  const undoable = useDeferredDelete<number>();
  const shown = useMemo(
    () => (undoable.pending.size ? threads.data.filter(t => !undoable.pending.has(t.threadId)) : threads.data),
    [threads.data, undoable.pending],
  );

  // Delete from a row: hidden at once, deleted from the phone when the Undo window closes (Gmail-style, no dialog).
  const swipeDelete = useCallback((t: Thread) => {
    undoable.schedule([t.threadId], `Conversation with ${t.name} deleted`, ids =>
      api.deleteThreads(ids).catch(() => ToastAndroid.show('Could not delete', ToastAndroid.SHORT)));
  }, [undoable]);

  // Mark read / unread from a row.
  const toggleRead = useCallback((t: Thread) => {
    const done = t.unread > 0 ? api.markThreadsRead([t.threadId]) : api.markThreadUnread(t.threadId);
    done.then(() => ToastAndroid.show(t.unread > 0 ? 'Marked as read' : 'Marked as unread', ToastAndroid.SHORT))
      .catch(() => ToastAndroid.show('Could not change read state', ToastAndroid.SHORT));
  }, []);
  const counts = useLive(() => api.counts(), [] as CategoryCount[]);
  useEffect(() => threads.refresh(), [filter, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  // A dialog, not Alert: Android alerts show at most 3 buttons, which hid most categories and Cancel.
  const [moving, setMoving] = useState<Thread>();
  const moveTo = (t: Thread) => setMoving(t);
  const confirmMove = (c: Category) => {
    if (moving) {
      api.setCategory(moving.threadId, moving.address, c);
      ToastAndroid.show(`Moved to ${CATEGORY_LABEL[c]}`, ToastAndroid.SHORT);
    }
    setMoving(undefined);
    sel.clear();
  };

  const changeFilter = (c: CategoryFilter) => {
    sel.clear(); // spec: changing tab clears the selection
    setFilter(c);
    setLimit(PAGE);
  };

  const selectAll = () => api.threadIds(filter).then(ids => sel.set(ids)).catch(() => {});

  const markSelectedRead = () =>
    api.markThreadsRead([...sel.selected])
      .then(() => { ToastAndroid.show(`${plural(sel.selected.size, 'conversation')} marked as read`, ToastAndroid.SHORT); sel.clear(); })
      .catch(() => ToastAndroid.show('Could not mark as read', ToastAndroid.SHORT));

  const deleteSelected = () => {
    const ids = [...sel.selected];
    Alert.alert(deleteTitle(ids.length, 'conversation'), 'All their messages will be deleted from this phone.', [
      {text: 'Cancel', style: 'cancel'}, // keeps the selection
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          api.deleteThreads(ids)
            .then(n => { sel.clear(); ToastAndroid.show(`${plural(n, 'conversation')} deleted`, ToastAndroid.SHORT); })
            .catch(() => ToastAndroid.show('Could not delete', ToastAndroid.SHORT)),
      },
    ]);
  };

  const tabUnread = counts.data.find(c => c.category === filter)?.unread ?? 0;
  const markAllRead = () => {
    setMenuOpen(false);
    api.markAllRead(filter).then(() => ToastAndroid.show('All marked as read', ToastAndroid.SHORT)).catch(() => ToastAndroid.show('Could not mark as read', ToastAndroid.SHORT));
  };

  const single = sel.selected.size === 1 ? threads.data.find(t => sel.selected.has(t.threadId)) : undefined;

  return (
    <View style={[styles.flex, {backgroundColor: scheme.background}]}>
      {sel.active ? (
        <SelectionBar count={sel.selected.size} onClose={sel.clear} actions={[
          {icon: 'selectAll', label: 'Select all', onPress: selectAll},
          ...(single ? [{icon: 'label' as const, label: 'Move to category', onPress: () => moveTo(single)}] : []),
          {icon: 'doneAll', label: 'Mark as read', onPress: markSelectedRead, disabled: !perm.role},
          {icon: 'delete', label: 'Delete', onPress: deleteSelected, disabled: !perm.role},
        ]} overflow={single && canCall(single.address, single.senders)
          ? [{icon: 'phone', label: `Call ${single.name}`, onPress: () => { sel.clear(); callNumber(single.address); }}] : []} />
      ) : (
        <Appbar.Header mode="small" statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
          <Appbar.Content title="Messages" titleStyle={TYPE.titleLarge} />
          <BarAction icon="search" label="Search messages" onPress={() => navigation.navigate('Search')} />
          <BarAction icon="settings" label="Settings" onPress={() => navigation.navigate('Settings')} />
          <Menu visible={menuOpen} onDismiss={() => setMenuOpen(false)}
            anchor={<BarAction icon="more" label="More options" onPress={() => setMenuOpen(true)} testID="inbox-more" />}>
            <Menu.Item title="Mark all as read" titleMaxFontSizeMultiplier={NO_FONT_CAP} disabled={!perm.role || tabUnread === 0} onPress={markAllRead} />
          </Menu>
        </Appbar.Header>
      )}

      {!perm.role && (
        <LimitedBanner icon="sms" text="Smart SMS isn't your SMS app. Sending, deleting and marking as read are off."
          action="Set default" onAction={() => NativeSmsRole.requestDefaultSmsApp().then(checkPerms)} />
      )}
      {perm.role && !perm.notif && (
        <LimitedBanner icon="bell" text="Notifications are off, so OTP alerts won't show." action="Turn on" onAction={() => NativeSmsRole.openAppNotificationSettings()} />
      )}
      {perm.role && !perm.contacts && (
        <LimitedBanner icon="person" text="Contacts access is off. Showing numbers instead of names." action="Allow"
          onAction={async () => {
            const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
            if (r === 'never_ask_again') NativeSmsRole.openAppSettings();
            checkPerms();
          }} />
      )}

      <CategoryChips value={filter} onChange={changeFilter} counts={counts.data} />
      {progress && (
        <View style={styles.progress} accessibilityLabel={`Sorting messages ${progress.done} of ${progress.total}`}>
          <ProgressBar progress={progress.total ? progress.done / progress.total : 0} color={scheme.primary} />
          <Text style={[TYPE.labelSmall, {color: scheme.onSurfaceVariant}]}>Sorting messages… {progress.done}/{progress.total}</Text>
        </View>
      )}

      <FlashList
        data={shown}
        keyExtractor={t => String(t.threadId)}
        onEndReached={() => threads.data.length >= limit && setLimit(limit + PAGE)}
        contentContainerStyle={{paddingBottom: insets.bottom + 96}}
        ListEmptyComponent={
          threads.loading ? null : (
            <EmptyState icon={filter === 'ALL' ? 'sms' : CATEGORY_ICON[filter]} category={filter === 'ALL' ? undefined : filter}
              title={EMPTY_TITLE[filter]} body={CATEGORY_HINT[filter]} testID={`empty-${filter}`}
              action={filter === 'ALL' && perm.role ? 'Start chat' : undefined} onAction={() => navigation.navigate('Compose')} />
          )
        }
        extraData={rowData}
        renderItem={({item}) => (
          <ConversationRow thread={item} showCategory={filter === 'ALL'} selecting={sel.active} selected={sel.selected.has(item.threadId)}
            onPress={() => sel.active
              ? sel.toggle(item.threadId)
              : navigation.navigate('Thread', {threadId: item.threadId, address: item.address, name: item.name, category: item.category})}
            onLongPress={() => { if (!sel.active) haptic('longPress'); sel.toggle(item.threadId); }}
            onDelete={perm.role ? () => swipeDelete(item) : undefined}
            onToggleRead={perm.role ? () => toggleRead(item) : undefined}
            onMove={() => moveTo(item)} swipeLeft={swipeLeft} swipeRight={swipeRight}
            onCall={canCall(item.address, item.senders) ? () => callNumber(item.address) : undefined} />
        )}
      />

      <FAB icon={ic('edit')} label="Start chat"
        style={[styles.fab, {bottom: insets.bottom + 16, backgroundColor: scheme.primaryContainer}]}
        color={scheme.onPrimaryContainer} disabled={!perm.role} visible={!sel.active}
        onPress={() => navigation.navigate('Compose')} accessibilityLabel="Start a new conversation" />

      <UndoSnackbar visible={undoable.visible} label={undoable.label} onUndo={undoable.undo} onDismiss={undoable.flush}
        bottom={insets.bottom + 72} />

      <Portal>
        <Dialog visible={!!moving} onDismiss={() => setMoving(undefined)} style={styles.dialog} testID="move-dialog">
          <Dialog.Title>Move to category</Dialog.Title>
          <Dialog.Content>
            <Text style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]}>
              Future messages from {moving?.name} will go here too.
            </Text>
          </Dialog.Content>
          <Dialog.ScrollArea style={styles.moveList}>
            <ScrollView>
            {CATEGORY_FILTERS.filter((c): c is Category => c !== 'ALL' && c !== moving?.category).map(c => (
              <List.Item key={c} title={CATEGORY_LABEL[c]} onPress={() => confirmMove(c)}
                left={() => (
                  <View style={[styles.moveIcon, {backgroundColor: tones[c].container}]}>
                    <Icon name={CATEGORY_ICON[c]} size={20} color={tones[c].onContainer} />
                  </View>
                )}
                accessibilityRole="button" accessibilityLabel={`Move to ${CATEGORY_LABEL[c]}`} testID={`move-${c}`} style={styles.moveItem} />
            ))}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setMoving(undefined)} contentStyle={styles.dialogBtn}>Cancel</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  fab: {position: 'absolute', right: SPACE.lg},
  progress: {paddingHorizontal: SPACE.lg, gap: SPACE.xs, paddingBottom: SPACE.xs},
  dialog: {maxHeight: '85%'},
  moveList: {paddingHorizontal: 0},
  dialogBtn: {minHeight: 48},
  moveItem: {paddingHorizontal: SPACE.xl, minHeight: 56},
  moveIcon: {width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center'},
});
