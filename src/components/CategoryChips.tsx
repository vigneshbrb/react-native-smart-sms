import React from 'react';
import {ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {CATEGORY_FILTERS, CATEGORY_LABEL, type CategoryCount, type CategoryFilter} from '../data/types';
import {useScheme} from '../theme/ThemeProvider';
import {CATEGORY_ICON, MAX_FONT_MULTIPLIER, SPACE} from '../theme/tokens';
import {Icon} from './Icon';
import {Pill} from './Pill';

type Props = {value: CategoryFilter; onChange: (c: CategoryFilter) => void; counts: CategoryCount[]};

/**
 * Filter chips. "All" first and default (spec sms-categorization). Each chip carries its category
 * icon and color; the selected one is filled with the category container color and bold (the unselected ones are outlined), so the
 * selection is visible without relying on color.
 */
export function CategoryChips({value, onChange, counts}: Props) {
  const {scheme, tones} = useScheme();
  const scale = Math.min(useWindowDimensions().fontScale, MAX_FONT_MULTIPLIER);
  const unread = (c: CategoryFilter) => counts.find(x => x.category === c)?.unread ?? 0;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row} accessibilityRole="tablist">
      {CATEGORY_FILTERS.map(c => {
        const n = unread(c);
        const selected = value === c;
        const label = n > 0 ? `${CATEGORY_LABEL[c]} ${n > 99 ? '99+' : n}` : CATEGORY_LABEL[c];
        const tone = c === 'ALL' ? undefined : tones[c];
        const fill = tone?.container ?? scheme.secondaryContainer;
        const onFill = tone?.onContainer ?? scheme.onSecondaryContainer;
        const iconColor = selected ? onFill : tone?.color ?? scheme.onSurfaceVariant;
        return (
          <Pill
            key={c}
            label={label}
            selected={selected}
            fill={fill}
            onFill={onFill}
            icon={size => <Icon name={CATEGORY_ICON[c]} size={Math.round(size * Math.min(scale, 1.5))} color={iconColor} />}
            onPress={() => onChange(c)}
            accessibilityRole="tab"
            accessibilityLabel={`${CATEGORY_LABEL[c]}${n ? `, ${n} unread` : ''}`}
            testID={`chip-${c}`}
          />
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // ScrollView defaults to flexGrow: 1; without this the chips stretch to share the inbox height.
  bar: {flexGrow: 0},
  row: {paddingHorizontal: SPACE.md, paddingVertical: SPACE.xs, gap: SPACE.sm},
});
