import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {Icon} from './Icon';
import {isMachineSender} from '../util/format';

export function Avatar({name, address, photoUri, size = 48}: {name: string; address: string; photoUri: string | null; size?: number}) {
  const {scheme} = useScheme();
  const style = {width: size, height: size, borderRadius: size / 2, backgroundColor: scheme.primaryContainer};
  if (photoUri) return <Image source={{uri: photoUri}} style={style} accessibilityIgnoresInvertColors />;
  const letter = name && name !== address && /\p{L}/u.test(name[0]) ? name[0].toUpperCase() : null;
  return (
    <View style={[style, styles.center]}>
      {letter ? (
        <Text style={{color: scheme.onPrimaryContainer, fontSize: size * 0.42, fontWeight: '500'}} maxFontSizeMultiplier={1.2}>
          {letter}
        </Text>
      ) : (
        <Icon name={isMachineSender(address) ? 'sms' : 'person'} color={scheme.onPrimaryContainer} size={size * 0.5} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({center: {alignItems: 'center', justifyContent: 'center'}});
