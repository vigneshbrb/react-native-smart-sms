import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {CATEGORY_ICON} from '../theme/tokens';
import type {Category} from '../data/types';
import {Icon} from './Icon';
import {isMachineSender} from '../util/format';

type Props = {name: string; address: string; photoUri: string | null; size?: number; category?: Category | null};

/**
 * Contact photo, initial, or icon. With a category the circle takes that category's container
 * color, and business senders show the category icon, so color always comes with a shape.
 */
export function Avatar({name, address, photoUri, size = 48, category}: Props) {
  const {scheme, tones} = useScheme();
  const tone = category ? tones[category] : undefined;
  const bg = tone?.container ?? scheme.primaryContainer;
  const fg = tone?.onContainer ?? scheme.onPrimaryContainer;
  const style = {width: size, height: size, borderRadius: size / 2, backgroundColor: bg};
  if (photoUri) return <Image source={{uri: photoUri}} style={style} accessibilityIgnoresInvertColors />;
  const letter = name && name !== address && /\p{L}/u.test(name[0]) ? name[0].toUpperCase() : null;
  const machine = isMachineSender(address);
  const icon = category && (machine || category !== 'PERSONAL') ? CATEGORY_ICON[category] : machine ? 'sms' : 'person';
  return (
    <View style={[style, styles.center]}>
      {letter ? (
        // The initial is artwork inside a fixed circle, like the icon below: it must not follow the font size.
        <Text style={{color: fg, fontSize: size * 0.42, fontWeight: '500'}} allowFontScaling={false}>
          {letter}
        </Text>
      ) : (
        <Icon name={icon} color={fg} size={size * 0.5} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({center: {alignItems: 'center', justifyContent: 'center'}});
