/** Splits SMS text into plain and tappable parts (web links, emails, phone numbers). Pure; no dependencies. */
export type LinkKind = 'url' | 'email' | 'phone';
export type LinkPart = {text: string; href?: string; kind?: LinkKind};

// Bare domains (no scheme, no "www.") only count with a well-known TLD, so "ok.Thanks" or "e.g" stay plain text.
const TLDS = 'com|net|org|in|co|io|me|app|dev|ly|gl|to|us|uk|info|biz|edu|gov|xyz|online|site|store|shop|link|page|live|tv|ai|ae|sg|au|ca|de|fr|ws|cc|im|be|bit';
const EMAIL = '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}';
const URL_ = `(?:https?:\\/\\/|www\\.)[^\\s<>"']+|(?:[A-Za-z0-9-]+\\.)+(?:${TLDS})\\b(?:\\/[^\\s<>"']*)?`;
const PHONE = '\\+\\d[\\d ()-]{8,16}\\d|\\b\\d{10}\\b';
const RE = new RegExp(`(${EMAIL})|(${URL_})|(${PHONE})`, 'gi');

const TRAIL = /[.,;:!?)\]}'"]+$/;

export function linkify(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let last = 0;
  const push = (t: string, extra?: Omit<LinkPart, 'text'>) => { if (t) parts.push({text: t, ...extra}); };
  for (const m of text.matchAll(RE)) {
    const start = m.index ?? 0;
    // A bare domain glued to a preceding word char or "@" is part of something else (e.g. an email already handled).
    if (m[2] && start > 0 && /[@\w/]/.test(text[start - 1])) continue;
    let raw = m[0];
    if (m[2]) raw = raw.replace(TRAIL, '');
    if (!raw) continue;
    if (start < last) continue;
    push(text.slice(last, start));
    if (m[1]) push(raw, {kind: 'email', href: `mailto:${raw}`});
    else if (m[2]) push(raw, {kind: 'url', href: /^https?:\/\//i.test(raw) ? raw : `https://${raw}`});
    else push(raw, {kind: 'phone', href: `tel:${raw.replace(/[^\d+]/g, '')}`});
    last = start + raw.length;
  }
  push(text.slice(last));
  return parts;
}
