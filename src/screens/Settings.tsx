import React, {useCallback, useEffect, useState} from 'react';
import {AppState, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Appbar, Button, Dialog, Divider, List, Portal, Switch} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import NativeSmsRole from '../native/NativeSmsRole';
import {api} from '../data/api';
import {CATEGORY_FILTERS, CATEGORY_HINT, CATEGORY_LABEL, type AppSettings, type Category} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {CATEGORY_ICON, SPACE, TYPE} from '../theme/tokens';
import {Icon} from '../components/Icon';
import {BarAction} from '../components/BarAction';
import {GestureSettingsSection} from '../components/GestureSettingsSection';

export function SettingsScreen({navigation}: {navigation: {goBack: () => void; navigate?: (screen: string) => void}}) {
  const {scheme, tones} = useScheme();
  const insets = useSafeAreaInsets();
  const [s, setS] = useState<AppSettings | null>(null);
  const [autofill, setAutofill] = useState(false);
  const [isDefault, setIsDefault] = useState(true);
  const [disclose, setDisclose] = useState(false);

  const refresh = useCallback(() => {
    api.settings().then(setS).catch(() => {});
    setAutofill(NativeSmsRole.isAutofillEnabled());
    setIsDefault(NativeSmsRole.isDefaultSmsApp());
  }, []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', st => st === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const toggle = (k: keyof AppSettings) => (v: boolean) => {
    setS(prev => (prev ? {...prev, [k]: v} : prev));
    api.setSetting(k, v).catch(refresh);
  };

  const row = (k: keyof AppSettings, title: string, desc: string) => (
    <List.Item title={title} description={desc} descriptionNumberOfLines={0} titleNumberOfLines={0}
      onPress={() => s && toggle(k)(!s[k])} accessibilityRole="switch" accessibilityState={{checked: !!s?.[k]}}
      right={() => (
        // The row is the switch for TalkBack; hiding the inner Switch avoids a second, duplicate stop.
        <View importantForAccessibility="no-hide-descendants">
          <Switch value={!!s?.[k]} onValueChange={toggle(k)} />
        </View>
      )} />
  );

  return (
    <View style={[styles.flex, {backgroundColor: scheme.background}]}>
      {/* App bar stays fixed; only the list scrolls, so content never slides under the status bar. */}
      <Appbar.Header statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
        <BarAction icon="back" label="Back" onPress={navigation.goBack} />
        <Appbar.Content title="Settings" titleStyle={TYPE.titleLarge} />
      </Appbar.Header>
      <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + SPACE.xl}}>

      <List.Section title="One-time passwords">
        {row('keyboardOtp', 'Keyboard OTP suggestion', 'Copies a new OTP so your keyboard can suggest it. Cleared after 60 seconds if unchanged.')}
        {row('otpOnLockScreen', 'Show OTP on lock screen', 'Off: the lock screen shows "OTP from sender" without the code.')}
        <List.Item
          title={autofill ? 'Autofill OTP is on' : 'Enable Autofill OTP'}
          description={autofill ? 'Smart SMS is your Autofill service. Change it in system settings.' : 'Offers the latest OTP directly in the keyboard strip of OTP fields (Android 11+).'}
          descriptionNumberOfLines={0} titleNumberOfLines={0}
          onPress={() => (autofill ? NativeSmsRole.openAutofillSettings() : setDisclose(true))}
        />
      </List.Section>
      <Divider />
      <List.Section title="Conversations">
        {row('smartReply', 'Smart reply', 'Suggests short replies, generated on this phone.')}
        {row('groupSenders', 'Group business senders', 'Shows one conversation per company, e.g. JD-HDFCBK-S and AX-HDFCBK together as HDFC Bank.')}
      </List.Section>
      <Divider />
      <GestureSettingsSection />
      <Divider />
      <List.Section title="Do Not Disturb">
        <List.Item title="Do Not Disturb" description="Auto-reply, and choose who can notify you while your phone is in Do Not Disturb."
          titleNumberOfLines={0} descriptionNumberOfLines={0} onPress={() => navigation.navigate?.('DoNotDisturb')} accessibilityRole="button" testID="dnd-entry" />
      </List.Section>
      <Divider />
      <List.Section title="Categories">
        {CATEGORIES.map(c => (
          <List.Item key={c} title={CATEGORY_LABEL[c]} description={CATEGORY_HINT[c]}
            descriptionNumberOfLines={0} titleNumberOfLines={0} testID={`legend-${c}`}
            left={() => (
              <View style={[styles.legendIcon, {backgroundColor: tones[c].container}]}>
                <Icon name={CATEGORY_ICON[c]} size={20} color={tones[c].onContainer} />
              </View>
            )} />
        ))}
      </List.Section>
      <Divider />
      <List.Section title="Default SMS app">
        <List.Item
          title={isDefault ? 'Change default SMS app' : 'Set Smart SMS as default'}
          description={isDefault ? 'Hand messaging back to another app. Your messages stay on the phone.' : 'Needed to send, delete and receive messages here.'}
          descriptionNumberOfLines={0} titleNumberOfLines={0}
          onPress={() => (isDefault ? NativeSmsRole.openDefaultAppsSettings() : NativeSmsRole.requestDefaultSmsApp().then(refresh))}
        />
      </List.Section>
      <Divider />
      <List.Section title="Privacy">
        <Text style={[TYPE.bodyMedium, styles.note, {color: scheme.onSurfaceVariant}]}>
          Smart SMS has no internet permission. Messages, contacts, categories and suggestions are processed and stored only on this
          phone, encrypted, and excluded from cloud backup.
        </Text>
      </List.Section>

      <Portal>
        <Dialog visible={disclose} onDismiss={() => setDisclose(false)} style={styles.dialog}>
          <Dialog.Title>Replace your Autofill service?</Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={styles.dialogText}>
            <Text style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]}>
              Android allows one Autofill service. Selecting Smart SMS replaces your current one (for example your password manager).
              You can switch back any time in system settings.
            </Text>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setDisclose(false)} contentStyle={styles.dialogBtn}>Cancel</Button>
            <Button onPress={() => { setDisclose(false); NativeSmsRole.openAutofillSettings(); }} contentStyle={styles.dialogBtn}>Continue</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      </ScrollView>
    </View>
  );
}

const CATEGORIES = CATEGORY_FILTERS.filter((c): c is Category => c !== 'ALL');

const styles = StyleSheet.create({
  flex: {flex: 1},
  note: {paddingHorizontal: SPACE.lg},
  dialogBtn: {minHeight: 48},
  dialog: {maxHeight: '85%'},
  dialogText: {paddingVertical: SPACE.md},
  legendIcon: {width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginLeft: SPACE.lg},
});
