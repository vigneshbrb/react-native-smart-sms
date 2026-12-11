import NativeSmsRole from '../native/NativeSmsRole';

/** Haptic tick (never throws: older native builds or tests may not have it). */
export function haptic(kind: 'longPress' | 'threshold' = 'longPress') {
  try {
    NativeSmsRole.haptic(kind);
  } catch {}
}
