import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import {Chip} from 'react-native-paper';
import {CATEGORY_FILTERS, CATEGORY_LABEL, type CategoryCount, type CategoryFilter} from '../data/types';

type Props = {value: CategoryFilter; onChange: (c: CategoryFilter) => void; counts: CategoryCount[]};

/** Filter chips. "All" first and default (spec sms-categorization). */
export function CategoryChips({value, onChange, counts}: Props) {
  const unread = (c: CategoryFilter) => counts.find(x => x.category === c)?.unread ?? 0;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.row} accessibilityRole="tablist">
      {CATEGORY_FILTERS.map(c => {
        const n = unread(c);
        const label = n > 0 ? `${CATEGORY_LABEL[c]} ${n > 99 ? '99+' : n}` : CATEGORY_LABEL[c];
        return (
          <Chip
            key={c}
            mode={value === c ? 'flat' : 'outlined'}
            selected={value === c}
            showSelectedCheck={false}
            onPress={() => onChange(c)}
            accessibilityRole="tab"
            accessibilityState={{selected: value === c}}
            accessibilityLabel={`${CATEGORY_LABEL[c]}${n ? `, ${n} unread` : ''}`}
            style={styles.chip}
            testID={`chip-${c}`}>
            {label}
          </Chip>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // ScrollView defaults to flexGrow: 1; without this the chips stretch to share the inbox height.
  bar: {flexGrow: 0},
  row: {paddingHorizontal: 12, paddingVertical: 8, gap: 8},
  chip: {minHeight: 40, justifyContent: 'center'},
});
