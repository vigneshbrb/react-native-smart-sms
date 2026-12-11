import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {api} from '../data/api';
import type {Message} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {highlight, shortTime} from '../util/format';
import {BarAction} from '../components/BarAction';
import {EmptyState} from '../components/EmptyState';

type Props = {navigation: {goBack: () => void; navigate: (s: string, p: object) => void}};

export function Search({navigation}: Props) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Message[]>([]);

  useEffect(() => {
    const t = setTimeout(() => (q.trim() ? api.search(q).then(setHits).catch(() => setHits([])) : setHits([])), 200);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <View style={[styles.flex, {backgroundColor: scheme.background, paddingTop: insets.top + 8}]}>
      {/* M3 search bar built from 48dp parts: Paper's Searchbar icons are 40dp. */}
      <View style={[styles.bar, {backgroundColor: scheme.surfaceContainerHigh}]}>
        <BarAction icon="back" label="Back" onPress={navigation.goBack} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search messages" autoFocus placeholderTextColor={scheme.onSurfaceVariant}
          maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel="Search messages" returnKeyType="search"
          style={[TYPE.bodyLarge, styles.input, {color: scheme.onSurface}]} testID="search-input" />
        {q ? <BarAction icon="close" label="Clear search" onPress={() => setQ('')} /> : null}
      </View>
      <FlashList
        data={hits}
        keyExtractor={m => String(m.id)}
        contentContainerStyle={{paddingBottom: insets.bottom + 16}}
        ListEmptyComponent={
          q.trim()
            ? <EmptyState icon="searchOff" title="No results" body={`Nothing matches "${q.trim()}". Try a name, number or word from the message.`} testID="search-empty" />
            : <EmptyState icon="search" title="Search your messages" body="Find any message by sender, number or text. Search runs on this phone only." testID="search-hint" />
        }
        renderItem={({item}) => (
          <Pressable android_ripple={{color: scheme.onSurface + '1F'}} style={styles.row}
            accessibilityRole="button" accessibilityLabel={`${item.name ?? item.address}: ${item.body}. ${shortTime(item.date)}`} accessibilityHint="Opens the conversation"
            onPress={() => navigation.navigate('Thread', {threadId: item.threadId, address: item.address, name: item.name ?? item.address, query: q})}>
            <View style={styles.line}>
              <Text style={[TYPE.titleMedium, styles.flex, {color: scheme.onSurface}]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
                {highlight(item.name ?? item.address, q).map((c, i) => (
                  <Text key={i} style={c.hit ? {color: scheme.primary} : undefined}>{c.text}</Text>
                ))}
              </Text>
              <Text style={[TYPE.labelMedium, {color: scheme.onSurfaceVariant}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>{shortTime(item.date)}</Text>
            </View>
            <Text style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]} numberOfLines={2} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
              {highlight(item.body, q).map((c, i) => (
                <Text key={i} style={c.hit ? {backgroundColor: scheme.tertiaryContainer, color: scheme.onTertiaryContainer} : undefined}>{c.text}</Text>
              ))}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  bar: {flexDirection: 'row', alignItems: 'center', marginHorizontal: SPACE.md, marginBottom: SPACE.sm, borderRadius: 28, minHeight: 56, paddingHorizontal: SPACE.xs},
  input: {flex: 1, minHeight: MIN_TOUCH, paddingVertical: SPACE.sm},
  row: {paddingHorizontal: 16, paddingVertical: 12, gap: 2, minHeight: 64},
  line: {flexDirection: 'row', gap: 8, alignItems: 'center'},
});
