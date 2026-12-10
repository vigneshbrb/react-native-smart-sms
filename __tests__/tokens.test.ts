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
