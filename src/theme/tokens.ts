/**
 * Material 3 color roles mapped to Android 12+ system dynamic colors (Material You).
 * Values are resource names; they are resolved to hex at runtime by the native module, so
 * the palette always follows the user's wallpaper / OS accent. Below Android 12 the
 * platform-default M3 baseline is used.
 */
export type Role =
  | 'primary' | 'onPrimary' | 'primaryContainer' | 'onPrimaryContainer'
  | 'secondary' | 'onSecondary' | 'secondaryContainer' | 'onSecondaryContainer'
  | 'tertiary' | 'onTertiary' | 'tertiaryContainer' | 'onTertiaryContainer'
  | 'background' | 'onBackground' | 'surface' | 'onSurface'
  | 'surfaceVariant' | 'onSurfaceVariant' | 'outline' | 'outlineVariant'
  | 'inverseSurface' | 'inverseOnSurface' | 'inversePrimary'
  | 'surfaceContainerLow' | 'surfaceContainer' | 'surfaceContainerHigh';

/** Error colors are not part of the dynamic palette; M3 uses fixed values. */
export type Scheme = Record<Role, string> & {error: string; onError: string};


export const LIGHT_ROLES: Record<Role, string> = {
  primary: 'system_accent1_600',
  onPrimary: 'system_accent1_0',
  primaryContainer: 'system_accent1_100',
  onPrimaryContainer: 'system_accent1_900',
  secondary: 'system_accent2_600',
  onSecondary: 'system_accent2_0',
  secondaryContainer: 'system_accent2_100',
  onSecondaryContainer: 'system_accent2_900',
  tertiary: 'system_accent3_600',
  onTertiary: 'system_accent3_0',
  tertiaryContainer: 'system_accent3_100',
  onTertiaryContainer: 'system_accent3_900',
  background: 'system_neutral1_10',
  onBackground: 'system_neutral1_900',
  surface: 'system_neutral1_10',
  onSurface: 'system_neutral1_900',
  surfaceVariant: 'system_neutral2_100',
  onSurfaceVariant: 'system_neutral2_700',
  outline: 'system_neutral2_500',
  outlineVariant: 'system_neutral2_200',
  inverseSurface: 'system_neutral1_800',
  inverseOnSurface: 'system_neutral1_50',
  inversePrimary: 'system_accent1_200',
  surfaceContainerLow: 'system_neutral1_50',
  surfaceContainer: 'system_neutral2_50',
  surfaceContainerHigh: 'system_neutral2_100',
};

export const DARK_ROLES: Record<Role, string> = {
  primary: 'system_accent1_200',
  onPrimary: 'system_accent1_800',
  primaryContainer: 'system_accent1_700',
  onPrimaryContainer: 'system_accent1_100',
  secondary: 'system_accent2_200',
  onSecondary: 'system_accent2_800',
  secondaryContainer: 'system_accent2_700',
  onSecondaryContainer: 'system_accent2_100',
  tertiary: 'system_accent3_200',
  onTertiary: 'system_accent3_800',
  tertiaryContainer: 'system_accent3_700',
  onTertiaryContainer: 'system_accent3_100',
  background: 'system_neutral1_900',
  onBackground: 'system_neutral1_100',
  surface: 'system_neutral1_900',
  onSurface: 'system_neutral1_100',
  surfaceVariant: 'system_neutral2_700',
  onSurfaceVariant: 'system_neutral2_200',
  outline: 'system_neutral2_400',
  outlineVariant: 'system_neutral2_700',
  inverseSurface: 'system_neutral1_100',
  inverseOnSurface: 'system_neutral1_800',
  inversePrimary: 'system_accent1_600',
  surfaceContainerLow: 'system_neutral1_900',
  surfaceContainer: 'system_neutral1_800',
  surfaceContainerHigh: 'system_neutral2_800',
};

/** Material 3 baseline (platform default) for Android < 12 or when resolution fails. */
export const BASELINE_LIGHT: Scheme = {
  error: '#B3261E', onError: '#FFFFFF',
  primary: '#6750A4', onPrimary: '#FFFFFF', primaryContainer: '#EADDFF', onPrimaryContainer: '#21005D',
  secondary: '#625B71', onSecondary: '#FFFFFF', secondaryContainer: '#E8DEF8', onSecondaryContainer: '#1D192B',
  tertiary: '#7D5260', onTertiary: '#FFFFFF', tertiaryContainer: '#FFD8E4', onTertiaryContainer: '#31111D',
  background: '#FFFBFE', onBackground: '#1C1B1F', surface: '#FFFBFE', onSurface: '#1C1B1F',
  surfaceVariant: '#E7E0EC', onSurfaceVariant: '#49454F', outline: '#79747E', outlineVariant: '#CAC4D0',
  inverseSurface: '#313033', inverseOnSurface: '#F4EFF4', inversePrimary: '#D0BCFF',
  surfaceContainerLow: '#F7F2FA', surfaceContainer: '#F3EDF7', surfaceContainerHigh: '#ECE6F0',
};

export const BASELINE_DARK: Scheme = {
  error: '#F2B8B5', onError: '#601410',
  primary: '#D0BCFF', onPrimary: '#381E72', primaryContainer: '#4F378B', onPrimaryContainer: '#EADDFF',
  secondary: '#CCC2DC', onSecondary: '#332D41', secondaryContainer: '#4A4458', onSecondaryContainer: '#E8DEF8',
  tertiary: '#EFB8C8', onTertiary: '#492532', tertiaryContainer: '#633B48', onTertiaryContainer: '#FFD8E4',
  background: '#1C1B1F', onBackground: '#E6E1E5', surface: '#1C1B1F', onSurface: '#E6E1E5',
  surfaceVariant: '#49454F', onSurfaceVariant: '#CAC4D0', outline: '#938F99', outlineVariant: '#49454F',
  inverseSurface: '#E6E1E5', inverseOnSurface: '#313033', inversePrimary: '#6750A4',
  surfaceContainerLow: '#1D1B20', surfaceContainer: '#211F26', surfaceContainerHigh: '#2B2930',
};

/** Resolve a scheme from the system palette map; any missing role falls back to baseline. */
export function resolveScheme(dark: boolean, system: Record<string, string>): Scheme {
  const roles = dark ? DARK_ROLES : LIGHT_ROLES;
  const base = dark ? BASELINE_DARK : BASELINE_LIGHT;
  const out = {error: base.error, onError: base.onError} as Scheme;
  (Object.keys(roles) as Role[]).forEach(r => {
    out[r] = system[roles[r]] ?? base[r];
  });
  return out;
}

/** M3 type scale (sizes only). No fontFamily: the OS system font is always used. */
export const TYPE = {
  displaySmall: {fontSize: 36, lineHeight: 44},
  headlineSmall: {fontSize: 24, lineHeight: 32},
  titleLarge: {fontSize: 22, lineHeight: 28},
  titleMedium: {fontSize: 16, lineHeight: 24, fontWeight: '500' as const},
  bodyLarge: {fontSize: 16, lineHeight: 24},
  bodyMedium: {fontSize: 14, lineHeight: 20},
  labelLarge: {fontSize: 14, lineHeight: 20, fontWeight: '500' as const},
  labelMedium: {fontSize: 12, lineHeight: 16, fontWeight: '500' as const},
  labelSmall: {fontSize: 11, lineHeight: 16, fontWeight: '500' as const},
};

/** Max system font scale we lay out for (spec: usable up to 200%). */
export const MAX_FONT_MULTIPLIER = 2;

/**
 * Category colors. These stay fixed (not wallpaper-driven) so a category always means the same
 * color, like M3 "custom colors". Each is an M3 tonal set: `color` (tone 40 light / 80 dark) for
 * icons and outlines, `container`/`onContainer` (90/10 light, 30/90 dark) for tags and selected
 * chips. Every pair meets WCAG AA against the surfaces it is drawn on (see tokens.test.ts), and
 * color is never the only signal: each category also has an icon and a label.
 */
export type CategoryTone = {color: string; onColor: string; container: string; onContainer: string};
export type CategoryKey = 'PERSONAL' | 'OTP' | 'TRANSACTIONS' | 'UPDATES' | 'PROMOTIONS' | 'SPAM';

export const CATEGORY_TONES: Record<'light' | 'dark', Record<CategoryKey, CategoryTone>> = {
  light: {
    PERSONAL: {color: '#005AC1', onColor: '#FFFFFF', container: '#D8E2FF', onContainer: '#001A41'},
    OTP: {color: '#006D3B', onColor: '#FFFFFF', container: '#98F7B5', onContainer: '#00210E'},
    TRANSACTIONS: {color: '#7A5900', onColor: '#FFFFFF', container: '#FFDEA1', onContainer: '#261900'},
    UPDATES: {color: '#006874', onColor: '#FFFFFF', container: '#97F0FF', onContainer: '#001F24'},
    PROMOTIONS: {color: '#9A25AE', onColor: '#FFFFFF', container: '#FFD6FE', onContainer: '#35003F'},
    SPAM: {color: '#BA1A1A', onColor: '#FFFFFF', container: '#FFDAD6', onContainer: '#410002'},
  },
  dark: {
    PERSONAL: {color: '#ADC6FF', onColor: '#002E69', container: '#004494', onContainer: '#D8E2FF'},
    OTP: {color: '#7CDA9A', onColor: '#00391B', container: '#005229', onContainer: '#98F7B5'},
    TRANSACTIONS: {color: '#F8BD2A', onColor: '#402D00', container: '#5C4200', onContainer: '#FFDEA1'},
    UPDATES: {color: '#4FD8EB', onColor: '#00363D', container: '#004F58', onContainer: '#97F0FF'},
    PROMOTIONS: {color: '#F9ABFF', onColor: '#570066', container: '#7B008F', onContainer: '#FFD6FE'},
    SPAM: {color: '#FFB4AB', onColor: '#690005', container: '#93000A', onContainer: '#FFDAD6'},
  },
};

/** Material icon per category (see components/Icon). "ALL" uses the inbox icon. */
export const CATEGORY_ICON = {
  ALL: 'inbox', PERSONAL: 'person', OTP: 'key', TRANSACTIONS: 'receipt',
  UPDATES: 'info', PROMOTIONS: 'offer', SPAM: 'report',
} as const;

/** 4dp spacing scale used across screens. */
export const SPACE = {xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32} as const;

/** Minimum touch target (Material / WCAG 2.5.8): 48dp. */
export const MIN_TOUCH = 48;

/** WCAG 2.x contrast ratio between two #RRGGBB colors. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map(i => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
