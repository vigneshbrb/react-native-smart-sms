import React, {useEffect, useState} from 'react';
import {PermissionsAndroid, Platform, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Button} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import NativeSmsRole from '../native/NativeSmsRole';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {Icon, type IconName} from '../components/Icon';
import {useIconSize} from '../theme/scale';

type Step = {key: 'role' | 'notifications' | 'contacts'; icon: IconName; title: string; why: string; cta: string};

/** Order per spec app-permissions: SMS role, notifications, contacts. Each with a one-line reason. */
const STEPS: Step[] = [
  {key: 'role', icon: 'sms', title: 'Make Smart SMS your SMS app', why: 'Needed to receive, send and organise your messages. Your messages stay on this phone.', cta: 'Set as default'},
  {key: 'notifications', icon: 'bell', title: 'Allow notifications', why: 'So OTPs and new messages show up instantly in the notification bar.', cta: 'Allow'},
  {key: 'contacts', icon: 'person', title: 'Show contact names', why: 'Used only on this phone to show names and photos instead of numbers.', cta: 'Allow'},
];

export function Onboarding({onDone}: {onDone: () => void}) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const iconSize = useIconSize();
  const [i, setI] = useState(0);
  const step = STEPS[i];

  // Steps already granted are skipped: holding the SMS role often grants notifications and contacts too.
  const granted = async (k: Step['key']) => {
    if (k === 'role') return NativeSmsRole.isDefaultSmsApp();
    if (k === 'notifications') return NativeSmsRole.notificationsEnabled();
    return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
  };
  const advance = async (from: number) => {
    for (let j = from; j < STEPS.length; j++) {
      if (!(await granted(STEPS[j].key).catch(() => false))) return setI(j);
    }
    onDone();
  };
  const next = () => advance(i + 1);
  useEffect(() => { advance(0); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const grant = async () => {
    try {
      if (step.key === 'role') await NativeSmsRole.requestDefaultSmsApp();
      if (step.key === 'notifications' && Number(Platform.Version) >= 33) await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS');
      if (step.key === 'contacts') await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
    } finally {
      next();
    }
  };

  return (
    <ScrollView
      style={{backgroundColor: scheme.background}}
      contentContainerStyle={[styles.wrap, {paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24}]}>
      <View style={[styles.hero, {backgroundColor: scheme.primaryContainer}]}>
        <Icon name={step.icon} size={48} color={scheme.onPrimaryContainer} />
      </View>
      <Text style={[TYPE.labelLarge, {color: scheme.primary}]}>Step {i + 1} of {STEPS.length}</Text>
      <Text style={[TYPE.headlineSmall, styles.center, {color: scheme.onBackground}]} accessibilityRole="header">
        {step.title}
      </Text>
      <Text style={[TYPE.bodyLarge, styles.center, {color: scheme.onSurfaceVariant}]}>{step.why}</Text>
      <View style={styles.privacy}>
        <Icon name="shield" size={iconSize(18)} color={scheme.onSurfaceVariant} />
        <Text style={[TYPE.bodyMedium, styles.shrink, {color: scheme.onSurfaceVariant}]}>No internet access. Nothing leaves your device.</Text>
      </View>
      <View style={styles.actions}>
        <Button mode="contained" onPress={grant} contentStyle={styles.btn} testID="onboarding-grant">
          {step.cta}
        </Button>
        <Button mode="text" onPress={next} contentStyle={styles.btn} testID="onboarding-skip">
          Not now
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: {flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, gap: 16},
  hero: {width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', marginBottom: 8},
  center: {textAlign: 'center'},
  shrink: {flexShrink: 1},
  privacy: {flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 8},
  actions: {marginTop: 'auto', alignSelf: 'stretch', gap: 8},
  btn: {minHeight: 48},
});
