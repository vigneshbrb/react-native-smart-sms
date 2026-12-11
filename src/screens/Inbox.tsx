import React, {useCallback, useEffect, useState} from 'react';
import {Alert, AppState, PermissionsAndroid, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {Appbar, Button, Dialog, FAB, List, Menu, Portal, ProgressBar} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import NativeSmsRole from '../native/NativeSmsRole';
import {api, useClassifyProgress, useLive} from '../data/api';
import {CATEGORY_FILTERS, CATEGORY_LABEL, type Category, type CategoryCount, type CategoryFilter, type Thread} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {ConversationRow} from '../components/ConversationRow';
import {CategoryChips} from '../components/CategoryChips';
import {LimitedBanner} from '../components/Banner';
import {ic} from '../components/Icon';
import {SelectionBar} from '../components/SelectionBar';
import {deleteTitle, plural, useSelection} from '../util/selection';

type Nav = {navigate: (screen: string, params?: object) => void};
const PAGE = 50;

export function Inbox({navigation}: {navigation: Nav}) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<CategoryFilter>('ALL'); // spec: All is default
  const [limit, setLimit] = useState(PAGE);
  const [perm, setPerm] = useState({role: true, notif: true, contacts: true});
  const [menuOpen, setMenuOpen] = useState(false);
  const sel = useSelection<number>();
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
  const counts = useLive(() => api.counts(), [] as CategoryCount[]);
  useEffect(() => threads.refresh(), [filter, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  // A dialog, not Alert: Android alerts show at most 3 buttons, which hid most categories and Cancel.
  const [moving, setMoving] = useState<Thread>();
  const moveTo = (t: Thread) => setMoving(t);
  const confirmMove = (c: Category) => {
    if (moving) api.setCategory(moving.threadId, moving.address, c);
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
    api.markThreadsRead([...sel.selected]).then(sel.clear).catch(() => ToastAndroid.show('Could not mark as read', ToastAndroid.SHORT));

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
    api.markAllRead(filter).catch(() => ToastAndroid.show('Could not mark as read', ToastAndroid.SHORT));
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
        ]} />
      ) : (
        <Appbar.Header mode="small" statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
          <Appbar.Content title="Messages" titleStyle={TYPE.titleLarge} />
          <Appbar.Action icon={ic('search')} onPress={() => navigation.navigate('Search')} accessibilityLabel="Search messages" />
          <Appbar.Action icon={ic('settings')} onPress={() => navigation.navigate('Settings')} accessibilityLabel="Settings" />
          <Menu visible={menuOpen} onDismiss={() => setMenuOpen(false)}
            anchor={<Appbar.Action icon={ic('more')} onPress={() => setMenuOpen(true)} accessibilityLabel="More options" testID="inbox-more" />}>
            <Menu.Item title="Mark all as read" disabled={!perm.role || tabUnread === 0} onPress={markAllRead} />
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
        data={threads.data}
        keyExtractor={t => String(t.threadId)}
        onEndReached={() => threads.data.length >= limit && setLimit(limit + PAGE)}
        contentContainerStyle={{paddingBottom: insets.bottom + 96}}
        ListEmptyComponent={
          threads.loading ? null : (
            <Text style={[TYPE.bodyLarge, styles.empty, {color: scheme.onSurfaceVariant}]}>
              {filter === 'ALL' ? 'No messages yet' : `No ${CATEGORY_LABEL[filter].toLowerCase()} messages`}
            </Text>
          )
        }
        extraData={sel.selected}
        renderItem={({item}) => (
          <ConversationRow thread={item} selecting={sel.active} selected={sel.selected.has(item.threadId)}
            onPress={() => sel.active
              ? sel.toggle(item.threadId)
              : navigation.navigate('Thread', {threadId: item.threadId, address: item.address, name: item.name})}
            onLongPress={() => sel.toggle(item.threadId)} />
        )}
      />

      <FAB icon={ic('edit')} label="Start chat"
        style={[styles.fab, {bottom: insets.bottom + 16, backgroundColor: scheme.primaryContainer}]}
        color={scheme.onPrimaryContainer} disabled={!perm.role} visible={!sel.active}
        onPress={() => navigation.navigate('Compose')} accessibilityLabel="Start a new conversation" />

      <Portal>
        <Dialog visible={!!moving} onDismiss={() => setMoving(undefined)} testID="move-dialog">
          <Dialog.Title>Move to category</Dialog.Title>
          <Dialog.Content>
            <Text style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]}>
              Future messages from {moving?.name} will go here too.
            </Text>
          </Dialog.Content>
          <Dialog.ScrollArea style={styles.moveList}>
            {CATEGORY_FILTERS.filter((c): c is Category => c !== 'ALL' && c !== moving?.category).map(c => (
              <List.Item key={c} title={CATEGORY_LABEL[c]} onPress={() => confirmMove(c)}
                accessibilityRole="button" testID={`move-${c}`} />
            ))}
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setMoving(undefined)}>Cancel</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  fab: {position: 'absolute', right: 16},
  empty: {textAlign: 'center', marginTop: 64},
  progress: {paddingHorizontal: 16, gap: 4, paddingBottom: 4},
  moveList: {paddingHorizontal: 0},
});
