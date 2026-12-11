import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import type {ContactSuggestion} from '../data/types';
import {splitRanges} from '../util/format';
import {Avatar} from './Avatar';

type Props = {item: ContactSuggestion; onPress: (item: ContactSuggestion) => void; hint?: string};

/** TalkBack label: who, which number, and whether you text them recently. */
export function suggestionLabel(s: ContactSuggestion): string {
  const parts = [s.name || s.number];
  if (s.label) parts.push(s.label);
  if (s.name) parts.push(s.number);
  if (s.recent) parts.push('recent');
  return parts.join(', ');
}

/** One recipient suggestion under the To field: avatar, name with the matched part bold, number and label. */
export function ContactSuggestionRow({item, onPress, hint = 'Sends to this number'}: Props) {
  const {scheme} = useScheme();
  const title = item.name || item.number;
  const titleRanges = item.name ? item.nameRanges : item.numberRanges;
  const hit = {color: scheme.primary, fontWeight: '700' as const};
  const chunks = (text: string, ranges: [number, number][]) =>
    splitRanges(text, ranges).map((c, i) => (
      <Text key={i} style={c.hit ? hit : undefined}>
        {c.text}
      </Text>
    ));
  return (
    <Pressable
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={suggestionLabel(item)}
      accessibilityHint={hint}
      testID={`suggestion-${item.number}`}
      android_ripple={{color: scheme.onSurface + '1F'}}
      style={styles.row}>
      <Avatar name={item.name} address={item.number} photoUri={item.photoUri} size={40} />
      <View style={styles.text}>
        <Text style={[TYPE.bodyLarge, {color: scheme.onSurface}]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
          {chunks(title, titleRanges)}
        </Text>
        {(!!item.name || item.recent) && (
          <Text style={[TYPE.bodyMedium, {color: scheme.onSurfaceVariant}]} numberOfLines={2} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
            {item.name ? chunks(item.number, item.numberRanges) : 'Recent'}
            {item.name && item.label ? `  ·  ${item.label}` : ''}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: SPACE.lg, minHeight: MIN_TOUCH + SPACE.md, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm},
  text: {flex: 1},
});
