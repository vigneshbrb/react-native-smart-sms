import React, {useEffect, useState} from 'react';
import {Linking, StatusBar} from 'react-native';
import {NavigationContainer, DefaultTheme, DarkTheme, type LinkingOptions} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import NativeSmsRole from './native/NativeSmsRole';
import {ThemeProvider, useScheme} from './theme/ThemeProvider';
import {Onboarding} from './screens/Onboarding';
import {Inbox} from './screens/Inbox';
import {ThreadScreen} from './screens/Thread';
import {Compose} from './screens/Compose';
import {Search} from './screens/Search';
import {SettingsScreen} from './screens/Settings';
import {DoNotDisturbScreen} from './screens/DoNotDisturb';
import {api} from './data/api';

const Stack = createNativeStackNavigator();

/** Notification deep links (smartsms://thread/<id>) and sms:/smsto: compose intents. */
const linking: LinkingOptions<object> = {
  prefixes: ['smartsms://'],
  config: {screens: {Thread: 'thread/:threadId', Compose: 'compose'}},
  getStateFromPath: (path, _options) => {
    const m = /^thread\/(\d+)(?:\?address=([^&]*))?/.exec(path);
    if (m) {
      const address = decodeURIComponent(m[2] ?? '');
      return {routes: [{name: 'Inbox'}, {name: 'Thread', params: {threadId: Number(m[1]), address, name: address}}]};
    }
    return undefined as never;
  },
  async getInitialURL() {
    const url = await Linking.getInitialURL();
    return url ? normalize(url) : null;
  },
  subscribe(listener) {
    const sub = Linking.addEventListener('url', ({url}) => listener(normalize(url)));
    return () => sub.remove();
  },
};

/** sms:+911234?body=hi -> smartsms://compose?address=+911234&body=hi */
function normalize(url: string): string {
  const m = /^(sms|smsto|mms|mmsto):([^?]*)(?:\?(.*))?$/i.exec(url);
  if (!m) return url;
  const body = new URLSearchParams(m[3] ?? '').get('body') ?? '';
  return `smartsms://compose?address=${encodeURIComponent(decodeURIComponent(m[2]).split(',')[0])}&body=${encodeURIComponent(body)}`;
}

function Root() {
  const {scheme, dark, reduceMotion} = useScheme();
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    // First launch = the app does not hold the role yet and the user has not been through onboarding.
    api.settings().then(() => setOnboarded(NativeSmsRole.isDefaultSmsApp())).catch(() => setOnboarded(false));
  }, []);

  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: {...(dark ? DarkTheme : DefaultTheme).colors, background: scheme.background, card: scheme.surface, text: scheme.onSurface, primary: scheme.primary, border: scheme.outlineVariant},
  };

  if (onboarded === null) return null;
  return (
    <>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {!onboarded ? (
        <Onboarding onDone={() => setOnboarded(true)} />
      ) : (
        <NavigationContainer theme={navTheme} linking={linking}>
          <Stack.Navigator screenOptions={{headerShown: false, animation: reduceMotion ? 'none' : 'default'}}>
            <Stack.Screen name="Inbox" component={Inbox as never} />
            <Stack.Screen name="Thread" component={ThreadScreen as never} />
            <Stack.Screen name="Compose" component={Compose as never} />
            <Stack.Screen name="Search" component={Search as never} />
            <Stack.Screen name="Settings" component={SettingsScreen as never} />
            <Stack.Screen name="DoNotDisturb" component={DoNotDisturbScreen as never} />
          </Stack.Navigator>
        </NavigationContainer>
      )}
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Root />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
