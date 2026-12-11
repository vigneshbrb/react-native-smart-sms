import React, {useEffect, useRef, useState} from 'react';
import {
  AccessibilityInfo, FlatList, KeyboardAvoidingView, PermissionsAndroid, Pressable, StyleSheet, Text, TextInput,
  ToastAndroid, View,
} from 'react-native';
import {Appbar, Button, IconButton} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {api} from '../data/api';
import type {ContactSuggestion} from '../data/types';
import NativeSmsRole from '../native/NativeSmsRole';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {ic} from '../components/Icon';
import {Avatar} from '../components/Avatar';
import {BarAction} from '../components/BarAction';
import {ContactSuggestionRow} from '../components/ContactSuggestionRow';
import {looksLikeNumber} from '../util/format';
import {SimNote, SimSelector} from '../components/SimSelector';
import {useSims} from '../util/sims';

type Props = {
  route: {params?: {address?: string; body?: string}};
  navigation: {goBack: () => void; replace: (s: string, p: object) => void};
};

type Recipient = {number: string; name: string; photoUri: string | null};

/** Wait this long after the last keystroke before searching contacts. */
export const SEARCH_DEBOUNCE_MS = 150;

/**
 * New message. Also the target of sms:/smsto: compose intents (default SMS role requirement).
 * Typing a name, initials or digits in To shows ranked contact suggestions (native, on device);
 * picking one turns it into a chip and moves focus to the message box. A raw number still works.
 */
export function Compose({route, navigation}: Props) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const initial = route.params?.address ?? '';
  const [recipient, setRecipient] = useState<Recipient | null>(initial ? {number: initial, name: '', photoUri: null} : null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ContactSuggestion[]>([]);
  const [granted, setGranted] = useState(true);
  const [body, setBody] = useState(route.params?.body ?? '');
  const bodyRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const toRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const seq = useRef(0);

  useEffect(() => {
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS).then(setGranted, () => setGranted(false));
  }, []);

  // Name for a recipient passed in by an sms: intent.
  useEffect(() => {
    if (!initial) return;
    api.contact(initial).then(c => setRecipient(r => (r && r.number === initial ? {...r, name: c.name === initial ? '' : c.name, photoUri: c.photoUri} : r)), () => {});
  }, [initial]);

  useEffect(() => {
    if (recipient) return;
    const id = ++seq.current;
    const q = query.trim();
    const t = setTimeout(() => {
      api.searchContacts(q, 20).then(r => {
        if (id !== seq.current) return;
        setResults(r);
        if (q) AccessibilityInfo.announceForAccessibility(r.length ? `${r.length} suggestions` : 'No matching contacts');
      }, () => {});
    }, q ? SEARCH_DEBOUNCE_MS : 0);
    return () => clearTimeout(t);
  }, [query, recipient, granted]);

  const pick = (r: Recipient) => {
    setRecipient(r);
    setQuery('');
    setResults([]);
    AccessibilityInfo.announceForAccessibility(`To ${r.name || r.number}`);
    setTimeout(() => bodyRef.current?.focus(), 0);
  };

  const clearRecipient = () => {
    setRecipient(null);
    setTimeout(() => toRef.current?.focus(), 0);
  };

  const askContacts = async () => {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
    if (r === 'never_ask_again') NativeSmsRole.openAppSettings();
    setGranted(r === 'granted');
  };

  const to = (recipient?.number ?? query).trim();
  // A half-typed number is not looked up; the SIM then follows the system default.
  const sim = useSims(-1, recipient?.number ?? (looksLikeNumber(to) && to.replace(/\D/g, '').length >= 7 ? to : ''));
  const send = async () => {
    if (!to || !body.trim() || sim.blocked) return;
    try {
      const threadId = await api.send(to, body.trim(), sim.subId);
      const c = await api.contact(to);
      navigation.replace('Thread', {threadId, address: to, name: c.name});
    } catch {
      ToastAndroid.show('Could not send', ToastAndroid.SHORT);
    }
  };

  const raw = query.trim();
  const showRaw = !recipient && looksLikeNumber(raw) && !results.some(r => r.number.replace(/\D/g, '') === raw.replace(/\D/g, ''));
  const input = [TYPE.bodyLarge, styles.input, {backgroundColor: scheme.surfaceContainerHigh, color: scheme.onSurface}];
  const muted = {color: scheme.onSurfaceVariant};

  const header = (
    <>
      {!recipient && !granted && (
        <View style={styles.permission} testID="contacts-permission">
          <Text style={[TYPE.bodyMedium, muted, styles.flex]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
            Allow contacts to find people by name.
          </Text>
          <Button onPress={askContacts} accessibilityLabel="Allow contacts access" contentStyle={styles.minTouch} compact>
            Allow
          </Button>
        </View>
      )}
      {showRaw && (
        <Pressable onPress={() => pick({number: raw, name: '', photoUri: null})} accessibilityRole="button"
          accessibilityLabel={`Send to ${raw}`} testID="suggestion-raw" android_ripple={{color: scheme.onSurface + '1F'}} style={styles.rawRow}>
          <Avatar name="" address={raw} photoUri={null} size={40} />
          <Text style={[TYPE.bodyLarge, {color: scheme.onSurface}, styles.flex]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
            Send to {raw}
          </Text>
        </Pressable>
      )}
      {!recipient && !raw && results.length > 0 && (
        <Text style={[TYPE.labelLarge, muted, styles.section]} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
          Recent
        </Text>
      )}
    </>
  );

  return (
    <KeyboardAvoidingView style={[styles.flex, {backgroundColor: scheme.background}]} behavior="padding">
      <Appbar.Header statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
        <BarAction icon="back" label="Back" onPress={navigation.goBack} />
        <Appbar.Content title="New message" titleStyle={TYPE.titleLarge} />
      </Appbar.Header>
      <View style={styles.pad}>
        {recipient ? (
          <View style={[styles.chip, {backgroundColor: scheme.secondaryContainer}]} testID="recipient-chip"
            accessible accessibilityLabel={`To ${recipient.name ? `${recipient.name}, ${recipient.number}` : recipient.number}`}>
            <Avatar name={recipient.name} address={recipient.number} photoUri={recipient.photoUri} size={32} />
            <Text style={[TYPE.labelLarge, styles.shrink, {color: scheme.onSecondaryContainer}]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
              {recipient.name || recipient.number}
            </Text>
            <IconButton icon={ic('close')} size={18} onPress={clearRecipient} iconColor={scheme.onSecondaryContainer}
              accessibilityLabel={`Remove ${recipient.name || recipient.number}`} testID="recipient-remove" style={styles.remove} />
          </View>
        ) : (
          <TextInput ref={toRef} value={query} onChangeText={setQuery} placeholder="To: name or number" autoFocus autoCorrect={false}
            autoCapitalize="none" autoComplete="off" returnKeyType="next"
            onSubmitEditing={() => {
              if (results[0] && !showRaw) pick(results[0]);
              else if (looksLikeNumber(raw)) pick({number: raw, name: '', photoUri: null});
            }}
            placeholderTextColor={scheme.onSurfaceVariant} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel="Recipient"
            accessibilityHint="Type a name or phone number" testID="to-input" style={input} />
        )}
      </View>
      {recipient ? (
        <View style={styles.flex} />
      ) : (
        <FlatList data={results} keyExtractor={r => `${r.contactId}:${r.number}`} keyboardShouldPersistTaps="handled"
          ListHeaderComponent={header} style={styles.flex} testID="suggestions"
          renderItem={({item}) => <ContactSuggestionRow item={item} onPress={pick} />} />
      )}
      <SimNote choice={sim} />
      <View style={[styles.compose, {paddingBottom: insets.bottom + 8}]}>
        <TextInput ref={bodyRef} value={body} onChangeText={setBody} placeholder="Text message" multiline autoFocus={!!recipient}
          placeholderTextColor={scheme.onSurfaceVariant} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel="Message" style={[input, styles.flex]} />
        <SimSelector choice={sim} />
        <IconButton icon={ic('send')} mode="contained" size={24} disabled={!to || !body.trim() || sim.blocked} onPress={send}
          containerColor={scheme.primary} iconColor={scheme.onPrimary} accessibilityLabel={sim.sendLabel} style={styles.send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  send: {width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2},
  flex: {flex: 1},
  shrink: {flexShrink: 1},
  pad: {padding: SPACE.md},
  input: {borderRadius: 24, paddingHorizontal: SPACE.lg, paddingVertical: 10, minHeight: MIN_TOUCH, maxHeight: 160},
  compose: {flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: SPACE.sm, gap: SPACE.xs},
  chip: {flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', minHeight: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2, paddingLeft: SPACE.sm, gap: SPACE.sm},
  remove: {width: MIN_TOUCH, height: MIN_TOUCH, margin: 0},
  permission: {flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.xs},
  minTouch: {minHeight: MIN_TOUCH},
  rawRow: {flexDirection: 'row', alignItems: 'center', gap: SPACE.lg, minHeight: MIN_TOUCH + SPACE.md, paddingHorizontal: SPACE.lg},
  section: {paddingHorizontal: SPACE.lg, paddingTop: SPACE.sm, paddingBottom: SPACE.xs},
});
