import React from 'react';
import {StyleSheet} from 'react-native';
import {Appbar} from 'react-native-paper';
import {MIN_TOUCH} from '../theme/tokens';
import {ic, type IconName} from './Icon';

type Props = {icon: IconName; label: string; onPress: () => void; disabled?: boolean; testID?: string};

/** App bar icon button with a real 48dp target (Paper's default is 40dp, which TalkBack and Accessibility Scanner flag). */
export function BarAction({icon, label, onPress, disabled, testID}: Props) {
  return (
    <Appbar.Action icon={ic(icon)} onPress={onPress} disabled={disabled} accessibilityLabel={label} testID={testID}
      style={styles.target} />
  );
}

const styles = StyleSheet.create({target: {width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, margin: 2}});
