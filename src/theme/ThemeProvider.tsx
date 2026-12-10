import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {AppState, Platform, useColorScheme} from 'react-native';
import {MD3DarkTheme, MD3LightTheme, PaperProvider, configureFonts, type MD3Theme} from 'react-native-paper';
import NativeSmsRole from '../native/NativeSmsRole';
import {resolveScheme, type Scheme} from './tokens';

type Ctx = {scheme: Scheme; dark: boolean};
const ThemeCtx = createContext<Ctx | null>(null);

function readSystemColors(): Record<string, string> {
  if (Platform.OS !== 'android') return {};
  try {
    return (NativeSmsRole.getSystemColors() as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}

/** Paper fonts with fontFamily removed so text always renders in the OS system font. */
function systemFonts(base: MD3Theme['fonts']): MD3Theme['fonts'] {
  const out: Record<string, object> = {};
  Object.entries(base).forEach(([k, v]) => {
    const rest = {...(v as object)};
    Reflect.deleteProperty(rest, 'fontFamily');
    out[k] = rest;
  });
  return configureFonts({config: out as never});
}

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const dark = useColorScheme() === 'dark'; // live: follows system dark mode without restart
  const [system, setSystem] = useState(readSystemColors);

  // Wallpaper / accent changes: re-read the palette whenever the app returns to foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') setSystem(readSystemColors());
    });
    return () => sub.remove();
  }, []);

  const scheme = useMemo(() => resolveScheme(dark, system), [dark, system]);
  const paper = useMemo<MD3Theme>(() => {
    const base = dark ? MD3DarkTheme : MD3LightTheme;
    return {
      ...base,
      dark,
      fonts: systemFonts(base.fonts),
      colors: {
        ...base.colors,
        ...scheme,
        elevation: {
          ...base.colors.elevation,
          level1: scheme.surfaceContainerLow,
          level2: scheme.surfaceContainer,
          level3: scheme.surfaceContainerHigh,
        },
      },
    };
  }, [dark, scheme]);

  return (
    <ThemeCtx.Provider value={{scheme, dark}}>
      <PaperProvider theme={paper}>{children}</PaperProvider>
    </ThemeCtx.Provider>
  );
}

export function useScheme(): Ctx {
  const c = useContext(ThemeCtx);
  if (!c) throw new Error('useScheme outside ThemeProvider');
  return c;
}
