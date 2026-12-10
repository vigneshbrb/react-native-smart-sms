import React, {useCallback, useEffect, useState} from 'react';
import {Alert, AppState, PermissionsAndroid, StyleSheet, Text, View} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {Appbar, FAB, Menu, ProgressBar} from 'react-native-paper';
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

type Nav = {navigate: (screen: string, params?: object) => void};
const PAGE = 50;

export function Inbox({navigation}: {navigation: Nav}) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<CategoryFilter>('ALL'); // spec: All is default
  const [limit, setLimit] = useState(PAGE);
  const [perm, setPerm] = useState({role: true, notif: true, contacts: true});
  const [menuFor, setMenuFor] = useState<Thread | null>(null);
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

  const moveTo = (t: Thread) => {
    setMenuFor(null);
    Alert.alert('Move to category', `Future messages from ${t.name} will go here too.`, [
      ...CATEGORY_FILTERS.filter((c): c is Category => c !== 'ALL' && c !== t.category).map(c => ({
        text: CATEGORY_LABEL[c],
        onPress: () => api.setCategory(t.threadId, t.address, c),
      })),
      {text: 'Cancel', style: 'cancel' as const},
    ]);
  };

  const deleteThread = (t: Thread) => {
    setMenuFor(null);
    Alert.alert('Delete conversation?', `All messages with ${t.name} will be deleted from this phone.`, [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: () => api.deleteThread(t.threadId)},
    ]);
  };

  return (
    <View style={[styles.flex, {backgroundColor: scheme.background}]}>
      <Appbar.Header mode="small" statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
        <Appbar.Content title="Messages" titleStyle={TYPE.titleLarge} />
        <Appbar.Action icon={ic('search')} onPress={() => navigation.navigate('Search')} accessibilityLabel="Search messages" />
        <Appbar.Action icon={ic('settings')} onPress={() => navigation.navigate('Settings')} accessibilityLabel="Settings" />
      </Appbar.Header>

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

      <CategoryChips value={filter} onChange={c => { setFilter(c); setLimit(PAGE); }} counts={counts.data} />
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
        renderItem={({item}) => (
          <Menu visible={menuFor?.threadId === item.threadId} onDismiss={() => setMenuFor(null)}
            anchor={
              <ConversationRow thread={item}
                onPress={() => navigation.navigate('Thread', {threadId: item.threadId, address: item.address, name: item.name})}
                onLongPress={() => setMenuFor(item)} />
            }>
            <Menu.Item title="Move to category…" onPress={() => moveTo(item)} />
            <Menu.Item title="Delete conversation" disabled={!perm.role} onPress={() => deleteThread(item)} />
          </Menu>
        )}
      />

      <FAB icon={ic('edit')} label="Start chat"
        style={[styles.fab, {bottom: insets.bottom + 16, backgroundColor: scheme.primaryContainer}]}
        color={scheme.onPrimaryContainer} disabled={!perm.role}
        onPress={() => navigation.navigate('Compose')} accessibilityLabel="Start a new conversation" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  fab: {position: 'absolute', right: 16},
  empty: {textAlign: 'center', marginTop: 64},
  progress: {paddingHorizontal: 16, gap: 4, paddingBottom: 4},
});
