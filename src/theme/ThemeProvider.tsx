import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {AccessibilityInfo, AppState, Platform, useColorScheme} from 'react-native';
import {MD3DarkTheme, MD3LightTheme, PaperProvider, type MD3Theme} from 'react-native-paper';
import NativeSmsRole from '../native/NativeSmsRole';
import {CATEGORY_TONES, resolveScheme, type CategoryKey, type CategoryTone, type Scheme} from './tokens';

/** tones: category colors for the current light/dark mode. reduceMotion: system "Remove animations". */
type Ctx = {scheme: Scheme; dark: boolean; tones: Record<CategoryKey, CategoryTone>; reduceMotion: boolean};
const ThemeCtx = createContext<Ctx | null>(null);

function readSystemColors(): Record<string, string> {
  if (Platform.OS !== 'android') return {};
  try {
    return (NativeSmsRole.getSystemColors() as Record<string, string>) ?? {};
  } catch {
    return {};
  }
}

/**
 * Paper fonts with fontFamily removed so text always renders in the OS system font (e.g. OnePlus Sans).
 * Not passed through configureFonts(), which merges Paper's own 'sans-serif' families back in.
 */
export function systemFonts(base: MD3Theme['fonts']): MD3Theme['fonts'] {
  const out: Record<string, object> = {};
  Object.entries(base).forEach(([k, v]) => {
    const rest = {...(v as object)};
    Reflect.deleteProperty(rest, 'fontFamily');
    out[k] = rest;
  });
  return out as unknown as MD3Theme['fonts'];
}

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const dark = useColorScheme() === 'dark'; // live: follows system dark mode without restart
  const [system, setSystem] = useState(readSystemColors);
  const [reduceMotion, setReduceMotion] = useState(false);

  // System "Remove animations": Paper animations are scaled to 0 and screen transitions are cut.
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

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
      animation: {...base.animation, scale: reduceMotion ? 0 : 1},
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
  }, [dark, scheme, reduceMotion]);

  const ctx = useMemo<Ctx>(() => ({scheme, dark, tones: CATEGORY_TONES[dark ? 'dark' : 'light'], reduceMotion}), [scheme, dark, reduceMotion]);

  return (
    <ThemeCtx.Provider value={ctx}>
      <PaperProvider theme={paper}>{children}</PaperProvider>
    </ThemeCtx.Provider>
  );
}

export function useScheme(): Ctx {
  const c = useContext(ThemeCtx);
  if (!c) throw new Error('useScheme outside ThemeProvider');
  return c;
}
