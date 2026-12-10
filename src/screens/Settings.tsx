import React, {useCallback, useEffect, useState} from 'react';
import {AppState, ScrollView, StyleSheet, Text} from 'react-native';
import {Appbar, Button, Dialog, Divider, List, Portal, Switch} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import NativeSmsRole from '../native/NativeSmsRole';
import {api} from '../data/api';
import type {AppSettings} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {ic} from '../components/Icon';

export function SettingsScreen({navigation}: {navigation: {goBack: () => void}}) {
  const {scheme} = useScheme();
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
    <List.Item title={title} description={desc} descriptionNumberOfLines={3} titleNumberOfLines={2}
      onPress={() => s && toggle(k)(!s[k])} accessibilityRole="switch" accessibilityState={{checked: !!s?.[k]}}
      right={() => <Switch value={!!s?.[k]} onValueChange={toggle(k)} accessibilityLabel={title} />} />
  );

  return (
    <ScrollView style={{backgroundColor: scheme.background}} contentContainerStyle={{paddingBottom: insets.bottom + 24}}>
      <Appbar.Header statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
        <Appbar.Action icon={ic('back')} onPress={navigation.goBack} accessibilityLabel="Back" />
        <Appbar.Content title="Settings" titleStyle={TYPE.titleLarge} />
      </Appbar.Header>

      <List.Section title="One-time passwords">
        {row('keyboardOtp', 'Keyboard OTP suggestion', 'Copies a new OTP so your keyboard can suggest it. Cleared after 60 seconds if unchanged.')}
        {row('otpOnLockScreen', 'Show OTP on lock screen', 'Off: the lock screen shows "OTP from sender" without the code.')}
        <List.Item
          title={autofill ? 'Autofill OTP is on' : 'Enable Autofill OTP'}
          description={autofill ? 'Smart SMS is your Autofill service. Change it in system settings.' : 'Offers the latest OTP directly in the keyboard strip of OTP fields (Android 11+).'}
          descriptionNumberOfLines={3}
          onPress={() => (autofill ? NativeSmsRole.openAutofillSettings() : setDisclose(true))}
        />
      </List.Section>
      <Divider />
      <List.Section title="Conversations">
        {row('smartReply', 'Smart reply', 'Suggests short replies, generated on this phone.')}
      </List.Section>
      <Divider />
      <List.Section title="Default SMS app">
        <List.Item
          title={isDefault ? 'Change default SMS app' : 'Set Smart SMS as default'}
          description={isDefault ? 'Hand messaging back to another app. Your messages stay on the phone.' : 'Needed to send, delete and receive messages here.'}
          descriptionNumberOfLines={3}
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
        <Dialog visible={disclose} onDismiss={() => setDisclose(false)}>
          <Dialog.Title>Replace your Autofill service?</Dialog.Title>
          <Dialog.Content>
            <Text style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]}>
              Android allows one Autofill service. Selecting Smart SMS replaces your current one (for example your password manager).
              You can switch back any time in system settings.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDisclose(false)}>Cancel</Button>
            <Button onPress={() => { setDisclose(false); NativeSmsRole.openAutofillSettings(); }}>Continue</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({note: {paddingHorizontal: 16}});
