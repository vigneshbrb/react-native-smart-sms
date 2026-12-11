import {useEffect, useReducer} from 'react';

/** How long a received OTP stays usable. Mirrors `OtpCache.TTL_MS` (OtpCache.kt); a test keeps the two equal. */
export const OTP_TTL_MS = 10 * 60 * 1000;

/**
 * True while an OTP received at `receivedAt` is inside its validity window (pass undefined for no OTP).
 * Re-renders once, when the window closes. Derived on each render, so recycled list cells stay correct.
 */
export function useOtpFresh(receivedAt: number | undefined): boolean {
  const [ticks, expire] = useReducer((n: number) => n + 1, 0);
  const fresh = receivedAt !== undefined && Date.now() < receivedAt + OTP_TTL_MS;
  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(expire, receivedAt! + OTP_TTL_MS - Date.now());
    return () => clearTimeout(timer);
  }, [fresh, receivedAt, ticks]);
  return fresh;
}
