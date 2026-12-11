import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Button} from 'react-native-paper';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {Icon, type IconName} from './Icon';
import {useIconSize, useLargeText} from '../theme/scale';

/** Limited-mode banner: what is off and one action to fix it. */
export function LimitedBanner({icon, text, action, onAction}: {icon: IconName; text: string; action: string; onAction: () => void}) {
  const {scheme} = useScheme();
  const iconSize = useIconSize();
  const large = useLargeText(); // text and button no longer fit side by side
  return (
    <View style={[styles.box, large && styles.stacked, {backgroundColor: scheme.secondaryContainer}]} accessibilityRole="alert">
      <Icon name={icon} size={iconSize(24)} color={scheme.onSecondaryContainer} />
      <Text style={[TYPE.bodyMedium, !large && styles.text, {color: scheme.onSecondaryContainer}]}>{text}</Text>
      <Button mode="text" onPress={onAction} compact textColor={scheme.primary} contentStyle={styles.btn}>
        {action}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 12, marginTop: 8, paddingLeft: 16, paddingRight: 4, paddingVertical: 8, borderRadius: 16},
  stacked: {flexDirection: 'column', alignItems: 'flex-start', gap: 4, paddingRight: 16},
  text: {flex: 1},
  btn: {minHeight: 48},
});
