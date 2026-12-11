import React from 'react';
import {Pressable, StyleSheet, Text, View, type AccessibilityRole} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {useIconSize} from '../theme/scale';
import {MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';

type Props = {
  label: string;
  onPress: () => void;
  /** Rendered before the label (size in dp, already scaled with the text). */
  icon?: (size: number) => React.ReactNode;
  selected?: boolean;
  /** Fill when selected, and its text/icon color. Defaults to secondaryContainer. */
  fill?: string;
  onFill?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

/**
 * M3 filter/suggestion chip with a real 48dp touch target: the pressable is 48dp tall and the
 * visible pill inside it is 36dp (scaling with font size), so TalkBack focus and Accessibility
 * Scanner see a 48dp control. Press feedback is a state layer, not an animation.
 */
export function Pill({label, onPress, icon, selected = false, fill, onFill, accessibilityRole = 'button', accessibilityLabel, accessibilityHint, testID}: Props) {
  const {scheme} = useScheme();
  const iconSize = useIconSize();
  const bg = fill ?? scheme.secondaryContainer;
  const fg = selected ? onFill ?? scheme.onSecondaryContainer : scheme.onSurfaceVariant;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityRole === 'tab' ? {selected} : undefined}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      testID={testID}
      style={styles.touch}>
      {({pressed}) => (
        <View style={[styles.pill, selected ? {backgroundColor: bg, borderColor: bg} : {borderColor: scheme.outline}]}>
          {pressed && <View style={[StyleSheet.absoluteFill, {backgroundColor: fg, opacity: 0.12}]} />}
          {icon?.(iconSize(18))}
          <Text style={[TYPE.labelLarge, styles.label, {color: fg, fontWeight: selected ? '700' : '500'}]}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: {minHeight: MIN_TOUCH, maxWidth: '100%', justifyContent: 'center'},
  label: {flexShrink: 1},
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, minHeight: 36, paddingHorizontal: SPACE.md, paddingVertical: SPACE.xs,
    borderRadius: 10, borderWidth: 1, overflow: 'hidden',
  },
});
