import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {CATEGORY_ICON, SPACE, TYPE} from '../theme/tokens';
import {CATEGORY_LABEL, type Category} from '../data/types';
import {Icon} from './Icon';
import {useIconSize} from '../theme/scale';

/**
 * Small category tag: icon + label on the category container color, so the category never
 * depends on color alone. Decorative for TalkBack: the parent's label already names the category.
 */
export function CategoryTag({category, testID}: {category: Category; testID?: string}) {
  const {tones} = useScheme();
  const iconSize = useIconSize();
  const t = tones[category];
  return (
    <View style={[styles.tag, {backgroundColor: t.container}]} importantForAccessibility="no-hide-descendants" testID={testID}>
      <Icon name={CATEGORY_ICON[category]} size={iconSize(14)} color={t.onContainer} />
      <Text style={[TYPE.labelSmall, {color: t.onContainer}]} numberOfLines={1}>
        {CATEGORY_LABEL[category]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, paddingHorizontal: SPACE.sm, paddingVertical: 2, borderRadius: 8, alignSelf: 'flex-start'},
});
