import React from 'react';
import {Appbar} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {type IconName} from './Icon';
import {BarAction} from './BarAction';

export type SelectionAction = {icon: IconName; label: string; onPress: () => void; disabled?: boolean};

/** Contextual top bar shown while items are selected. */
export function SelectionBar({count, onClose, actions}: {count: number; onClose: () => void; actions: SelectionAction[]}) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  return (
    <Appbar.Header mode="small" statusBarHeight={insets.top} style={{backgroundColor: scheme.surfaceContainerHigh}}>
      <BarAction icon="close" label="Exit selection" onPress={onClose} />
      <Appbar.Content title={`${count} selected`} titleStyle={TYPE.titleLarge} accessibilityLiveRegion="polite" />
      {actions.map(a => (
        <BarAction key={a.label} icon={a.icon} label={a.label} onPress={a.onPress} disabled={a.disabled} testID={`sel-${a.icon}`} />
      ))}
    </Appbar.Header>
  );
}
