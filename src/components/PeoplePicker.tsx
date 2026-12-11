import React, {useEffect, useRef, useState} from 'react';
import {FlatList, Modal, PermissionsAndroid, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {Appbar, Button, IconButton} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {api} from '../data/api';
import type {ContactSuggestion, DndPick} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {looksLikeNumber} from '../util/format';
import {ic} from './Icon';
import {Avatar} from './Avatar';
import {BarAction} from './BarAction';
import {ContactSuggestionRow} from './ContactSuggestionRow';

/** Same phone written as +91 98765 43210 or 9876543210 (matches the native rule). */
const numberKey = (n: string) => n.replace(/\D/g, '').slice(-10);

type Props = {title: string; empty: string; people: DndPick[]; onChange: (people: DndPick[]) => void; testID: string};

/** A short list of chosen people with remove buttons, and a full-screen contact search to add more. */
export function PeoplePicker({title, empty, people, onChange, testID}: Props) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ContactSuggestion[]>([]);
  const [granted, setGranted] = useState(true);
  const seq = useRef(0);

  useEffect(() => {
    if (!open) return;
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CONTACTS).then(setGranted, () => setGranted(false));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = ++seq.current;
    const t = setTimeout(() => {
      api.searchContacts(query.trim(), 30).then(r => id === seq.current && setResults(r), () => {});
    }, query ? 150 : 0);
    return () => clearTimeout(t);
  }, [query, open, granted]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const add = (p: DndPick) => {
    if (!people.some(x => numberKey(x.number) === numberKey(p.number))) onChange([...people, p]);
    close();
  };
  const askContacts = async () => {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
    setGranted(r === 'granted');
  };

  const raw = query.trim();
  const text = {color: scheme.onSurface};
  const muted = {color: scheme.onSurfaceVariant};

  return (
    <View testID={testID}>
      <Text style={[TYPE.labelLarge, muted, styles.heading]} accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
        {title}
      </Text>
      {people.length === 0 && (
        <Text style={[TYPE.bodyMedium, muted, styles.pad]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{empty}</Text>
      )}
      {people.map(p => (
        <View key={p.number} style={styles.row}>
          <Avatar name={p.name} address={p.number} photoUri={null} size={40} />
          <View style={styles.flex} accessible accessibilityLabel={p.name ? `${p.name}, ${p.number}` : p.number}>
            <Text style={[TYPE.bodyLarge, text]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{p.name || p.number}</Text>
            {!!p.name && <Text style={[TYPE.bodyMedium, muted]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{p.number}</Text>}
          </View>
          <IconButton icon={ic('close')} size={20} style={styles.remove} accessibilityLabel={`Remove ${p.name || p.number}`}
            testID={`${testID}-remove-${p.number}`} onPress={() => onChange(people.filter(x => x.number !== p.number))} />
        </View>
      ))}
      <Button mode="outlined" onPress={() => setOpen(true)} style={styles.add} contentStyle={styles.minTouch}
        accessibilityLabel={`Add to ${title.toLowerCase()}`} testID={`${testID}-add`}>
        Add contact
      </Button>

      <Modal visible={open} onRequestClose={close} animationType="none" statusBarTranslucent>
        <View style={[styles.flex, {backgroundColor: scheme.background, paddingBottom: insets.bottom}]}>
          <Appbar.Header statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
            <BarAction icon="back" label="Back" onPress={close} />
            <Appbar.Content title="Add contact" titleStyle={TYPE.titleLarge} titleMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER} />
          </Appbar.Header>
          <View style={styles.pad}>
            <TextInput value={query} onChangeText={setQuery} placeholder="Name or number" autoFocus autoCorrect={false}
              placeholderTextColor={scheme.onSurfaceVariant} accessibilityLabel="Search contacts" testID={`${testID}-search`}
              maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
              style={[TYPE.bodyLarge, styles.input, {backgroundColor: scheme.surfaceContainerHigh}, text]} />
          </View>
          {!granted && (
            <View style={styles.row}>
              <Text style={[TYPE.bodyMedium, muted, styles.flex]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
                Allow contacts to find people by name.
              </Text>
              <Button onPress={askContacts} contentStyle={styles.minTouch} accessibilityLabel="Allow contacts access">Allow</Button>
            </View>
          )}
          <FlatList data={results} keyExtractor={r => `${r.contactId}:${r.number}`} keyboardShouldPersistTaps="handled"
            ListHeaderComponent={looksLikeNumber(raw) ? (
              <Pressable onPress={() => add({name: '', number: raw})} accessibilityRole="button" accessibilityLabel={`Add ${raw}`}
                style={styles.row} testID={`${testID}-raw`}>
                <Avatar name="" address={raw} photoUri={null} size={40} />
                <Text style={[TYPE.bodyLarge, text, styles.flex]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>Add {raw}</Text>
              </Pressable>
            ) : undefined}
            renderItem={({item}) => (
              <ContactSuggestionRow item={item} hint="Adds this number" onPress={c => add({name: c.name, number: c.number})} />
            )} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  heading: {paddingHorizontal: SPACE.lg, paddingTop: SPACE.md, paddingBottom: SPACE.xs},
  pad: {paddingHorizontal: SPACE.lg, paddingVertical: SPACE.xs},
  row: {flexDirection: 'row', alignItems: 'center', gap: SPACE.lg, minHeight: MIN_TOUCH + SPACE.sm, paddingHorizontal: SPACE.lg},
  remove: {width: MIN_TOUCH, height: MIN_TOUCH, margin: 0},
  add: {alignSelf: 'flex-start', marginHorizontal: SPACE.lg, marginVertical: SPACE.sm},
  minTouch: {minHeight: MIN_TOUCH},
  input: {borderRadius: 24, paddingHorizontal: SPACE.lg, paddingVertical: 10, minHeight: MIN_TOUCH},
});
