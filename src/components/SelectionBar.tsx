import React, {useState} from 'react';
import {Appbar, Menu} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import {ic, type IconName} from './Icon';
import {BarAction} from './BarAction';
import {NO_FONT_CAP, useLargeText} from '../theme/scale';

export type SelectionAction = {icon: IconName; label: string; onPress: () => void; disabled?: boolean};

/**
 * Contextual top bar shown while items are selected. [overflow] actions go in a "More options" menu so the
 * bar keeps room for the count on narrow screens and at large font sizes.
 */
export function SelectionBar({count, onClose, actions, overflow = []}: {
  count: number; onClose: () => void; actions: SelectionAction[]; overflow?: SelectionAction[];
}) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [menu, setMenu] = useState(false);
  const large = useLargeText(); // the bar has room for the number only; TalkBack still hears "selected"
  return (
    <Appbar.Header mode="small" statusBarHeight={insets.top} style={{backgroundColor: scheme.surfaceContainerHigh}}>
      <BarAction icon="close" label="Exit selection" onPress={onClose} />
      <Appbar.Content title={large ? `${count}` : `${count} selected`} titleStyle={TYPE.titleLarge} accessibilityLiveRegion="polite"
        accessible={large} accessibilityLabel={`${count} selected`} />
      {actions.map(a => (
        <BarAction key={a.label} icon={a.icon} label={a.label} onPress={a.onPress} disabled={a.disabled} testID={`sel-${a.icon}`} />
      ))}
      {overflow.length > 0 && (
        <Menu visible={menu} onDismiss={() => setMenu(false)}
          anchor={<BarAction icon="more" label="More options" onPress={() => setMenu(true)} testID="sel-more" />}>
          {overflow.map(a => (
            <Menu.Item key={a.label} title={a.label} leadingIcon={ic(a.icon)} disabled={a.disabled} testID={`sel-${a.icon}`}
              titleMaxFontSizeMultiplier={NO_FONT_CAP} onPress={() => { setMenu(false); a.onPress(); }} />
          ))}
        </Menu>
      )}
    </Appbar.Header>
  );
}
