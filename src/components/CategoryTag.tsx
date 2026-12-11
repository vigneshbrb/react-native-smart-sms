import React from 'react';
import {StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {CATEGORY_ICON, MAX_FONT_MULTIPLIER, SPACE, TYPE} from '../theme/tokens';
import {CATEGORY_LABEL, type Category} from '../data/types';
import {Icon} from './Icon';

/**
 * Small category tag: icon + label on the category container color, so the category never
 * depends on color alone. Decorative for TalkBack: the parent's label already names the category.
 */
export function CategoryTag({category, testID}: {category: Category; testID?: string}) {
  const {tones} = useScheme();
  // The icon grows with the text (up to the 200% we lay out for) so the pair stays balanced.
  const scale = Math.min(useWindowDimensions().fontScale, MAX_FONT_MULTIPLIER);
  const t = tones[category];
  return (
    <View style={[styles.tag, {backgroundColor: t.container}]} importantForAccessibility="no-hide-descendants" testID={testID}>
      <Icon name={CATEGORY_ICON[category]} size={Math.round(14 * scale)} color={t.onContainer} />
      <Text style={[TYPE.labelSmall, {color: t.onContainer}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} numberOfLines={1}>
        {CATEGORY_LABEL[category]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, paddingHorizontal: SPACE.sm, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start'},
});
