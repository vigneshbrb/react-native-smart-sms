import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {FlashList} from '@shopify/flash-list';
import {Searchbar} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {api} from '../data/api';
import type {Message} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, TYPE} from '../theme/tokens';
import {highlight, shortTime} from '../util/format';
import {ic} from '../components/Icon';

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
      <Searchbar value={q} onChangeText={setQ} placeholder="Search messages" autoFocus icon={ic('back')} onIconPress={navigation.goBack}
        clearIcon={ic('close')} style={styles.bar} accessibilityLabel="Search messages" />
      <FlashList
        data={hits}
        keyExtractor={m => String(m.id)}
        contentContainerStyle={{paddingBottom: insets.bottom + 16}}
        ListEmptyComponent={q.trim() ? <Text style={[TYPE.bodyLarge, styles.empty, {color: scheme.onSurfaceVariant}]}>No results</Text> : null}
        renderItem={({item}) => (
          <Pressable android_ripple={{color: scheme.onSurface + '1F'}} style={styles.row}
            accessibilityLabel={`${item.name}: ${item.body}`}
            onPress={() => navigation.navigate('Thread', {threadId: item.threadId, address: item.address, name: item.name ?? item.address, query: q})}>
            <View style={styles.line}>
              <Text style={[TYPE.titleMedium, styles.flex, {color: scheme.onSurface}]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
                {highlight(item.name ?? item.address, q).map((c, i) => (
                  <Text key={i} style={c.hit ? {color: scheme.primary} : undefined}>{c.text}</Text>
                ))}
              </Text>
              <Text style={[TYPE.labelMedium, {color: scheme.onSurfaceVariant}]}>{shortTime(item.date)}</Text>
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
  bar: {marginHorizontal: 12, marginBottom: 8},
  row: {paddingHorizontal: 16, paddingVertical: 12, gap: 2, minHeight: 64},
  line: {flexDirection: 'row', gap: 8, alignItems: 'center'},
  empty: {textAlign: 'center', marginTop: 48},
});
