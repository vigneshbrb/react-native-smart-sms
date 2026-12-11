import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Button} from 'react-native-paper';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import type {Category} from '../data/types';
import {Icon, type IconName} from './Icon';

type Props = {icon: IconName; title: string; body?: string; category?: Category; action?: string; onAction?: () => void; testID?: string};

/** Centered empty state: tinted icon, title, one line of help and an optional action. */
export function EmptyState({icon, title, body, category, action, onAction, testID}: Props) {
  const {scheme, tones} = useScheme();
  const bg = category ? tones[category].container : scheme.surfaceContainerHigh;
  const fg = category ? tones[category].onContainer : scheme.onSurfaceVariant;
  return (
    <View style={styles.wrap} testID={testID} accessible accessibilityLabel={[title, body].filter(Boolean).join('. ')}>
      <View style={[styles.circle, {backgroundColor: bg}]}>
        <Icon name={icon} size={40} color={fg} />
      </View>
      <Text style={[TYPE.titleMedium, styles.center, {color: scheme.onSurface}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityRole="header">
        {title}
      </Text>
      {body ? (
        <Text style={[TYPE.bodyMedium, styles.center, {color: scheme.onSurfaceVariant}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
          {body}
        </Text>
      ) : null}
      {action && onAction ? (
        <Button mode="contained-tonal" onPress={onAction} contentStyle={styles.btn} style={styles.action}>
          {action}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {alignItems: 'center', paddingHorizontal: SPACE.xxl, paddingTop: 64, gap: SPACE.sm},
  circle: {width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: SPACE.sm},
  center: {textAlign: 'center'},
  action: {marginTop: SPACE.sm},
  btn: {minHeight: MIN_TOUCH},
});
