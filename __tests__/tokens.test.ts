import {BASELINE_DARK, BASELINE_LIGHT, DARK_ROLES, LIGHT_ROLES, resolveScheme} from '../src/theme/tokens';

describe('theme tokens', () => {
  it('maps every M3 role to a system dynamic color resource', () => {
    expect(LIGHT_ROLES).toMatchSnapshot('light');
    expect(DARK_ROLES).toMatchSnapshot('dark');
    Object.values({...LIGHT_ROLES, ...DARK_ROLES}).forEach(v => expect(v).toMatch(/^system_(accent[123]|neutral[12])_\d+$/));
  });

  it('uses system palette when available', () => {
    const s = resolveScheme(false, {system_accent1_600: '#123456'});
    expect(s.primary).toBe('#123456');
    expect(s.surface).toBe(BASELINE_LIGHT.surface); // missing -> baseline
  });

  it('falls back to M3 baseline below Android 12', () => {
    expect(resolveScheme(true, {})).toEqual(BASELINE_DARK);
    expect(resolveScheme(false, {})).toEqual(BASELINE_LIGHT);
  });
});

describe('category colors', () => {
  const {CATEGORY_TONES, CATEGORY_ICON, contrast} = require('../src/theme/tokens');
  const {CATEGORY_FILTERS} = require('../src/data/types');
  // Light surfaces span neutral1_10 (surface) to neutral2_100 (containers); dark ones neutral1_900 to neutral2_800.
  const SURFACES = {
    light: [BASELINE_LIGHT.surface, BASELINE_LIGHT.surfaceContainerHigh, '#FFFFFF', '#E1E2EC'],
    dark: [BASELINE_DARK.surface, BASELINE_DARK.surfaceContainerHigh, '#000000', '#303034'],
  } as const;

  it('defines a tone and an icon for every category', () => {
    const cats = CATEGORY_FILTERS.filter((c: string) => c !== 'ALL');
    for (const mode of ['light', 'dark'] as const) expect(Object.keys(CATEGORY_TONES[mode]).sort()).toEqual([...cats].sort());
    expect(Object.keys(CATEGORY_ICON).sort()).toEqual([...CATEGORY_FILTERS].sort());
    expect(CATEGORY_TONES).toMatchSnapshot('tones');
  });

  it('meets WCAG AA: text 4.5:1 on its container and on surfaces', () => {
    for (const mode of ['light', 'dark'] as const) {
      for (const t of Object.values(CATEGORY_TONES[mode]) as {color: string; onColor: string; container: string; onContainer: string}[]) {
        expect(contrast(t.onContainer, t.container)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.onColor, t.color)).toBeGreaterThanOrEqual(4.5);
        // `color` is used for chip icons and could carry text: hold it to 4.5:1, above the 3:1 non-text minimum.
        SURFACES[mode].forEach(s => expect(contrast(t.color, s)).toBeGreaterThanOrEqual(4.5));
      }
    }
  });

  it('keeps categories distinguishable from each other', () => {
    for (const mode of ['light', 'dark'] as const) {
      const containers = Object.values(CATEGORY_TONES[mode]).map((t: any) => t.container);
      expect(new Set(containers).size).toBe(containers.length);
    }
  });

  it('computes WCAG contrast', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 0);
    expect(contrast('#777777', '#777777')).toBe(1);
  });
});
