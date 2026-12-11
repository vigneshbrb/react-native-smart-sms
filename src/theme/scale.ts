/**
 * Text follows the system settings, as in other Android apps:
 * - Font size: React Native sizes all text in sp. Never cap it (no maxFontSizeMultiplier); let layouts grow.
 * - Display size: layouts are in dp, so they only need to wrap on the narrower screen.
 * - Bold text: React Native adds Configuration.fontWeightAdjustment to every Text and TextInput (Android 12+).
 * A change to any of the three recreates the Activity, so open screens redraw with the new values. Font and
 * display size keep the open screen; Bold text also reloads React (see MainActivity), which returns to the inbox.
 */
import {useWindowDimensions} from 'react-native';

/** From this font scale, side-by-side layouts stop fitting a phone and stack instead. */
export const LARGE_TEXT = 1.3;

/** Overrides a library's built-in cap (Paper's Menu.Item stops at 1.5x). In React Native 0 means "no maximum". */
export const NO_FONT_CAP = 0;

/** The one rule for an icon that sits next to text: it grows and shrinks by the same factor as the text. */
export const scaledIcon = (base: number, fontScale: number) => Math.round(base * fontScale);

export const useFontScale = () => useWindowDimensions().fontScale || 1;

export const useLargeText = () => useFontScale() >= LARGE_TEXT;

export function useIconSize() {
  const fontScale = useFontScale();
  return (base: number) => scaledIcon(base, fontScale);
}
