/** Short relative time for lists: "14:05", "Mon", "12 Dec", "12/12/24". */
export function shortTime(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const n = new Date(now);
  const sameDay = d.toDateString() === n.toDateString();
  if (sameDay) return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  const days = (now - ts) / 86_400_000;
  if (days < 7) return d.toLocaleDateString([], {weekday: 'short'});
  if (d.getFullYear() === n.getFullYear()) return d.toLocaleDateString([], {day: 'numeric', month: 'short'});
  return d.toLocaleDateString();
}

/** Alphanumeric sender IDs / short codes (no text replies, spec smart-reply). */
export function isMachineSender(address: string): boolean {
  const digits = address.replace(/\D/g, '');
  return !(digits.length >= 10 && /^[\d+\s\-()]+$/.test(address));
}

/** Split text into [before, match, after] chunks for every case-insensitive hit of [q]. */
export function highlight(text: string, q: string): {text: string; hit: boolean}[] {
  if (!q.trim()) return [{text, hit: false}];
  const out: {text: string; hit: boolean}[] = [];
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  let i = 0;
  for (;;) {
    const j = lower.indexOf(needle, i);
    if (j < 0) break;
    if (j > i) out.push({text: text.slice(i, j), hit: false});
    out.push({text: text.slice(j, j + needle.length), hit: true});
    i = j + needle.length;
  }
  if (i < text.length) out.push({text: text.slice(i), hit: false});
  return out;
}

/** Split text into hit/non-hit chunks from [start, end) ranges (as returned by native contact search). */
export function splitRanges(text: string, ranges: [number, number][]): {text: string; hit: boolean}[] {
  const out: {text: string; hit: boolean}[] = [];
  let i = 0;
  [...ranges]
    .sort((a, b) => a[0] - b[0])
    .forEach(([s, e]) => {
      const start = Math.max(i, Math.min(s, text.length));
      const end = Math.min(Math.max(e, start), text.length);
      if (start > i) out.push({text: text.slice(i, start), hit: false});
      if (end > start) out.push({text: text.slice(start, end), hit: true});
      i = Math.max(i, end);
    });
  if (i < text.length || out.length === 0) out.push({text: text.slice(i), hit: false});
  return out;
}

/** True when the To field holds something we can send to as-is (a phone number or short code). */
export function looksLikeNumber(q: string): boolean {
  const t = q.trim();
  return /\d/.test(t) && /^[\d+\-().\s]+$/.test(t) && t.replace(/\D/g, '').length >= 3;
}

/** Context action chips for a thread (spec: "Copy code" for OTP threads). */
export function contextChips(last: {otp?: {code: string}; type: number} | undefined): {label: string; code: string}[] {
  if (last?.type === 1 && last.otp) return [{label: 'Copy code', code: last.otp.code}];
  return [];
}
