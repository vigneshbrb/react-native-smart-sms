import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Button} from 'react-native-paper';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {Icon, type IconName} from './Icon';

/** Limited-mode banner: what is off and one action to fix it. */
export function LimitedBanner({icon, text, action, onAction}: {icon: IconName; text: string; action: string; onAction: () => void}) {
  const {scheme} = useScheme();
  return (
    <View style={[styles.box, {backgroundColor: scheme.secondaryContainer}]} accessibilityRole="alert">
      <Icon name={icon} color={scheme.onSecondaryContainer} />
      <Text style={[TYPE.bodyMedium, styles.text, {color: scheme.onSecondaryContainer}]}>{text}</Text>
      <Button mode="text" onPress={onAction} compact textColor={scheme.primary} contentStyle={styles.btn}>
        {action}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 12, marginTop: 8, paddingLeft: 16, paddingRight: 4, paddingVertical: 8, borderRadius: 16},
  text: {flex: 1},
  btn: {minHeight: 48},
});
