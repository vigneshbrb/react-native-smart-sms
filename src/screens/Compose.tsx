import React, {useState} from 'react';
import {KeyboardAvoidingView, StyleSheet, TextInput, ToastAndroid, View} from 'react-native';
import {Appbar, IconButton} from 'react-native-paper';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {api} from '../data/api';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, TYPE} from '../theme/tokens';
import {ic} from '../components/Icon';
import {BarAction} from '../components/BarAction';

type Props = {
  route: {params?: {address?: string; body?: string}};
  navigation: {goBack: () => void; replace: (s: string, p: object) => void};
};

/** New message. Also the target of sms:/smsto: compose intents (default SMS role requirement). */
export function Compose({route, navigation}: Props) {
  const {scheme} = useScheme();
  const insets = useSafeAreaInsets();
  const [to, setTo] = useState(route.params?.address ?? '');
  const [body, setBody] = useState(route.params?.body ?? '');

  const send = async () => {
    if (!to.trim() || !body.trim()) return;
    try {
      const threadId = await api.send(to.trim(), body.trim());
      const c = await api.contact(to.trim());
      navigation.replace('Thread', {threadId, address: to.trim(), name: c.name});
    } catch {
      ToastAndroid.show('Could not send', ToastAndroid.SHORT);
    }
  };

  const input = [TYPE.bodyLarge, styles.input, {backgroundColor: scheme.surfaceContainerHigh, color: scheme.onSurface}];
  return (
    <KeyboardAvoidingView style={[styles.flex, {backgroundColor: scheme.background}]} behavior="padding">
      <Appbar.Header statusBarHeight={insets.top} style={{backgroundColor: scheme.surface}}>
        <BarAction icon="back" label="Back" onPress={navigation.goBack} />
        <Appbar.Content title="New message" titleStyle={TYPE.titleLarge} />
      </Appbar.Header>
      <View style={styles.pad}>
        <TextInput value={to} onChangeText={setTo} placeholder="To: phone number" keyboardType="phone-pad" autoFocus={!to}
          placeholderTextColor={scheme.onSurfaceVariant} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel="Recipient" style={input} />
      </View>
      <View style={styles.flex} />
      <View style={[styles.compose, {paddingBottom: insets.bottom + 8}]}>
        <TextInput value={body} onChangeText={setBody} placeholder="Text message" multiline autoFocus={!!to}
          placeholderTextColor={scheme.onSurfaceVariant} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} accessibilityLabel="Message" style={[input, styles.flex]} />
        <IconButton icon={ic('send')} mode="contained" size={24} disabled={!to.trim() || !body.trim()} onPress={send}
          containerColor={scheme.primary} iconColor={scheme.onPrimary} accessibilityLabel="Send" style={styles.send} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  send: {width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2},
  flex: {flex: 1},
  pad: {padding: 12},
  input: {borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, minHeight: 48, maxHeight: 160},
  compose: {flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8, gap: 4},
});
