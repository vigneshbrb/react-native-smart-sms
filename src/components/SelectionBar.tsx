import React from 'react';
import {Appbar} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {ic, type IconName} from './Icon';

export type SelectionAction = {icon: IconName; label: string; onPress: () => void; disabled?: boolean};

/** Contextual top bar shown while items are selected. */
export function SelectionBar({count, onClose, actions}: {count: number; onClose: () => void; actions: SelectionAction[]}) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  return (
    <Appbar.Header mode="small" statusBarHeight={insets.top} style={{backgroundColor: scheme.surfaceContainerHigh}}>
      <Appbar.Action icon={ic('close')} onPress={onClose} accessibilityLabel="Exit selection" />
      <Appbar.Content title={`${count} selected`} titleStyle={TYPE.titleLarge} accessibilityLiveRegion="polite" />
      {actions.map(a => (
        <Appbar.Action key={a.label} icon={ic(a.icon)} onPress={a.onPress} disabled={a.disabled} accessibilityLabel={a.label} testID={`sel-${a.icon}`} />
      ))}
    </Appbar.Header>
  );
}
