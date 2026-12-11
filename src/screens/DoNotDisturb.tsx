import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, View} from 'react-native';
import {Appbar, Divider, List, RadioButton, Switch} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {api} from '../data/api';
import type {DndSettings} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {BarAction} from '../components/BarAction';
import {PeoplePicker} from '../components/PeoplePicker';

export const RECOMMENDED_REPLIES = [
  "I'm busy right now, I'll reply soon.",
  'In a meeting, will call you back.',
  'Driving, will reply when I stop.',
  'Sleeping, will reply in the morning.',
];

const RECIPIENTS: [DndSettings['recipients'], string][] = [
  ['everyone', 'Everyone who texts'],
  ['contacts', 'Contacts only'],
  ['selected', 'Selected contacts'],
];

const REPEATS: [number, string][] = [
  [0, 'Only once each time Do Not Disturb is on'],
  [60, 'Again after 1 hour'],
  [240, 'Again after 4 hours'],
];

/**
 * Settings → Do Not Disturb. The app only follows the phone's Do Not Disturb (including its schedules);
 * everything here is stored natively, so it works while the app is closed.
 */
export function DoNotDisturbScreen({navigation}: {navigation: {goBack: () => void}}) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [s, setS] = useState<DndSettings | null>(null);
  const [active, setActive] = useState(false);
  const [custom, setCustom] = useState(false);
  // Saves run one after another so an older value never overwrites a newer one.
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const refresh = useCallback(() => {
    api.dnd().then(r => {
      setS(r.settings);
      setActive(r.active);
      setCustom(!RECOMMENDED_REPLIES.includes(r.settings.message));
    }).catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', st => st === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const update = (patch: Partial<DndSettings>) => {
    if (!s) return;
    const next = {...s, ...patch};
    setS(next);
    saving.current = saving.current.then(() => api.setDnd(next)).catch(() => {
      ToastAndroid.show('Could not save', ToastAndroid.SHORT);
      refresh();
    });
  };

  const muted = {color: scheme.onSurfaceVariant};
  const note = (text: string) => (
    <Text style={[TYPE.bodyMedium, styles.note, muted]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{text}</Text>
  );

  const toggle = (key: 'enabled' | 'autoReply' | 'onlyAllowed', title: string, desc: string) => (
    <List.Item title={title} description={desc} descriptionNumberOfLines={6} titleNumberOfLines={3} testID={`dnd-${key}`}
      titleMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER} descriptionMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
      onPress={() => update({[key]: !s?.[key]})} accessibilityRole="switch" accessibilityState={{checked: !!s?.[key]}}
      right={() => (
        <View importantForAccessibility="no-hide-descendants">
          <Switch value={!!s?.[key]} onValueChange={v => update({[key]: v})} />
        </View>
      )} />
  );

  const radio = (key: string, label: string, checked: boolean, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="radio" accessibilityState={{checked}} accessibilityLabel={label}
      android_ripple={{color: scheme.onSurface + '1F'}} style={styles.radio} testID={`dnd-${key}`}>
      <View importantForAccessibility="no-hide-descendants">
        <RadioButton.Android value={key} status={checked ? 'checked' : 'unchecked'} onPress={onPress} />
      </View>
      <Text style={[TYPE.bodyLarge, styles.flex, {color: scheme.onSurface}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{label}</Text>
    </Pressable>
  );

  const heading = (text: string) => (
    <Text style={[TYPE.labelLarge, styles.heading, muted]} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{text}</Text>
  );

  return (
    <KeyboardAvoidingView style={[styles.flex, {backgroundColor: scheme.background}]} behavior="padding">
      <Appbar.Header statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
        <BarAction icon="back" label="Back" onPress={navigation.goBack} />
        <Appbar.Content title="Do Not Disturb" titleStyle={TYPE.titleLarge} titleMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER} />
      </Appbar.Header>
      {s && (
        <ScrollView contentContainerStyle={{paddingBottom: insets.bottom + SPACE.xl}} keyboardShouldPersistTaps="handled">
          {toggle('enabled', 'Use Do Not Disturb mode', 'Works only while your phone is in Do Not Disturb, including its schedules.')}
          <List.Item title={active ? 'Do Not Disturb is on now' : 'Do Not Disturb is off now'} titleNumberOfLines={3}
            description="Open the phone's Do Not Disturb settings" descriptionNumberOfLines={3} testID="dnd-system"
            titleMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER} descriptionMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            accessibilityRole="button" onPress={api.openDndSettings} />
          {note('One-time passwords always arrive. Their notification goes away once you copy the code or open the message, and after 10 minutes.')}

          {s.enabled && (
            <>
              <Divider style={styles.divider} />
              {toggle('autoReply', 'Auto-reply', 'Sends an SMS from your number while Do Not Disturb is on. Your plan’s SMS charges apply.')}
              {s.autoReply && (
                <>
                  {heading('Message')}
                  <View accessibilityRole="radiogroup">
                    {RECOMMENDED_REPLIES.map((m, i) => radio(`message-${i}`, m, !custom && s.message === m, () => {
                      setCustom(false);
                      update({message: m});
                    }))}
                    {radio('message-custom', 'Custom message', custom, () => setCustom(true))}
                  </View>
                  {custom && (
                    <View style={styles.note}>
                      <TextInput value={s.message} onChangeText={message => update({message})} multiline maxLength={300}
                        placeholder="Write your reply" placeholderTextColor={scheme.onSurfaceVariant} testID="dnd-custom"
                        accessibilityLabel="Custom auto-reply message" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
                        style={[TYPE.bodyLarge, styles.input, {backgroundColor: scheme.surfaceContainerHigh, color: scheme.onSurface}]} />
                      {!s.message.trim() && (
                        <Text style={[TYPE.bodyMedium, {color: scheme.error}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
                          No reply is sent while the message is empty.
                        </Text>
                      )}
                    </View>
                  )}
                  {heading('Who gets a reply')}
                  <View accessibilityRole="radiogroup">
                    {RECIPIENTS.map(([v, label]) => radio(`recipients-${v}`, label, s.recipients === v, () => update({recipients: v})))}
                  </View>
                  {s.recipients === 'selected' && (
                    <PeoplePicker testID="dnd-replyTo" title="Reply to" empty="Nobody yet, so no replies are sent."
                      people={s.replyTo} onChange={replyTo => update({replyTo})} />
                  )}
                  {heading('Same person')}
                  <View accessibilityRole="radiogroup">
                    {REPEATS.map(([v, label]) => radio(`repeat-${v}`, label, s.replyAgainMinutes === v, () => update({replyAgainMinutes: v})))}
                  </View>
                  {note('Never sent to businesses, short codes, OTP or spam messages.')}
                </>
              )}

              <Divider style={styles.divider} />
              {toggle('onlyAllowed', 'Only notify for allowed contacts',
                'Messages from anyone else still reach your inbox, with a silent, minimised notification.')}
              {s.onlyAllowed && (
                <>
                  <PeoplePicker testID="dnd-allowed" title="Allowed contacts" empty="Nobody yet, so every message arrives silently."
                    people={s.allowed} onChange={allowed => update({allowed})} />
                  {note('Whether allowed contacts ring or pop up is up to the phone’s Do Not Disturb. To let them through, allow messages from contacts or starred contacts there.')}
                </>
              )}
            </>
          )}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  note: {paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm, gap: SPACE.xs},
  heading: {paddingHorizontal: SPACE.lg, paddingTop: SPACE.md, paddingBottom: SPACE.xs},
  radio: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, minHeight: MIN_TOUCH, paddingHorizontal: SPACE.sm, paddingVertical: SPACE.xs},
  input: {borderRadius: 16, paddingHorizontal: SPACE.lg, paddingVertical: 10, minHeight: MIN_TOUCH * 2, textAlignVertical: 'top'},
  divider: {marginVertical: SPACE.sm},
});
