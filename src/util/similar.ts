import type {Message} from '../data/types';
import {dayKey, dayLabel, summarize, txnOf, type TxnNote} from './money';

/**
 * Grouping of near-identical messages in a conversation (bank alerts, repeated offers, OTPs, delivery updates).
 *
 * Similarity rule:
 * 1. Each body becomes a template: lowercased, with the OTP span, URLs, amounts, dates, times, masked account or card
 *    numbers and every other token that contains a digit (reference IDs, balances, counts) replaced by a placeholder.
 * 2. Two incoming messages are similar when their templates are equal, or (machine senders only) when the Jaccard
 *    index of their template word sets is at least {@link MACHINE_JACCARD}.
 * 3. A group is built from nearby messages: a message joins an open group if at most {@link MAX_GAP} non-matching
 *    messages lie between it and the group's oldest member. An outgoing message always closes every open group, so a
 *    reply never ends up hidden behind a collapsed card.
 * Personal conversations (phone numbers) are only grouped on equal templates, need 3+ messages, and never jump over
 * another message. Outgoing, MMS and very short messages are never grouped.
 *
 * Money is never grouped: every debit, credit or refund alert is a record of its own, and two alike ones may be the
 * same money moving twice (see money.ts, which flags those instead). A transaction also closes every open group, so
 * no collapsed card ever hides one between its members.
 */

export const MACHINE_JACCARD = 0.75;
export const MAX_GAP = 2;
/** A template needs this many words to be compared at all ("ok", "Thanks!" are not "similar information"). */
export const MIN_WORDS = 3;

const PATTERNS: [RegExp, string][] = [
  [/\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|in|co|ly|me|io|net|org|app)(?:\/\S*)?/gi, ' <url> '],
  [/(?:rs\.?|inr|₹|\$|usd|eur|€|£)\s*[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s*(?:rs\.?|inr|₹|\/-)/gi, ' <amt> '],
  [/\b\d{1,4}[-/.](?:\d{1,2}|[a-z]{3,9})[-/.]\d{2,4}\b/gi, ' <date> '],
  [/\b\d{1,2}[\s-]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:[\s,-]+\d{2,4})?\b/gi, ' <date> '],
  [/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b/gi, ' <date> '],
  [/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|hrs)?\b/gi, ' <time> '],
  [/(?:\b[x*]+|\*+)\d{2,}\b/gi, ' <acct> '],
  [/\S*\d\S*/g, ' <num> '],
];

/** The body with its variable parts masked, e.g. "rs 500 debited from a/c xx1234" → "<amt> debited from a/c <acct>". */
export function template(body: string, otp?: Message['otp']): string {
  let t = otp ? body.slice(0, otp.start) + ' <otp> ' + body.slice(otp.end) : body;
  t = t.toLowerCase();
  for (const [re, mask] of PATTERNS) t = t.replace(re, mask);
  return t.replace(/[^\p{L}\p{N}<>/\s]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

/** Jaccard index of two word sets. */
export function jaccard(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  if (!a.size && !b.size) return 1;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  let both = 0;
  for (const w of small) if (big.has(w)) both++;
  return both / (a.size + b.size - both);
}

type Shape = {text: string; words: Set<string>};
type Rule = {threshold: number; gap: number; minSize: number};

const RULES: Record<'machine' | 'personal', Rule> = {
  machine: {threshold: MACHINE_JACCARD, gap: MAX_GAP, minSize: 2},
  personal: {threshold: 1, gap: 0, minSize: 3},
};

// Templates are cached per body: re-grouping after a new message or a page load only templates the new ones.
const cache = new Map<string, Shape>();
const CACHE_MAX = 5000;

function shape(m: Message): Shape | null {
  if (m.type !== 1 || m.isMms || m.images.length || !m.body || txnOf(m)) return null;
  const id = m.otp ? `${m.otp.start}:${m.otp.end}:${m.body}` : m.body;
  let s = cache.get(id);
  if (!s) {
    const text = template(m.body, m.otp);
    s = {text, words: new Set(text.split(' '))};
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(id, s);
  }
  return s.words.size >= MIN_WORDS ? s : null;
}

export function isSimilar(a: Message, b: Message, machine = true): boolean {
  const sa = shape(a), sb = shape(b);
  if (!sa || !sb) return false;
  return sa.text === sb.text || (machine && jaccard(sa.words, sb.words) >= RULES.machine.threshold);
}

/** One row of the conversation: a message, or a run of similar ones (newest first, like the list). */
export type Grouped = {kind: 'message'; message: Message} | {kind: 'group'; messages: Message[]};

/**
 * Groups [messages] (newest first, as the thread list holds them). The result keeps that order; a group sits where its
 * newest message is. O(n × open groups), and at most MAX_GAP + 1 groups are ever open.
 */
export function groupSimilar(messages: readonly Message[], machine: boolean): Grouped[] {
  const rule = machine ? RULES.machine : RULES.personal;
  type Open = {head: Shape; members: Message[]; last: number};
  const slot: (Open | null)[] = new Array(messages.length).fill(null); // group owned by the row of its newest message
  const owner: (Open | null)[] = new Array(messages.length).fill(null);
  let open: Open[] = [];

  messages.forEach((m, i) => {
    const s = shape(m);
    if (m.type !== 1 || txnOf(m)) { open = []; return; } // a reply or a transaction closes every group
    open = open.filter(g => i - g.last - 1 <= rule.gap);
    if (!s) return;
    const g = open.find(o => o.head.text === s.text || (rule.threshold < 1 && jaccard(o.head.words, s.words) >= rule.threshold));
    if (g) {
      g.members.push(m);
      g.last = i;
      owner[i] = g;
    } else {
      const fresh = {head: s, members: [m], last: i};
      open.push(fresh);
      slot[i] = fresh;
      owner[i] = fresh;
    }
  });

  const out: Grouped[] = [];
  messages.forEach((m, i) => {
    const g = owner[i];
    if (!g || g.members.length < rule.minSize) out.push({kind: 'message', message: m});
    else if (slot[i] === g) out.push({kind: 'group', messages: g.members});
  });
  return out;
}

/**
 * A FlashList row: a message (inside an expanded group or not), a collapsed group, an expanded group's header, or a
 * day's money summary.
 */
export type Row =
  | {kind: 'message'; key: string; message: Message; grouped?: boolean}
  | {kind: 'collapsed'; key: string; messages: Message[]}
  | {kind: 'expanded'; key: string; messages: Message[]}
  | {kind: 'summary'; key: string; day: string; text: string};

/**
 * Flattens groups into list rows. A group is expanded when any of its message keys is in [expanded], so it stays open
 * when a newer similar message arrives or an older page joins it. In the inverted list the header row comes last, so it
 * shows above the group's oldest message.
 */
export function threadRows(groups: readonly Grouped[], expanded: ReadonlySet<string>, keyOf: (m: Message) => string): Row[] {
  const rows: Row[] = [];
  for (const g of groups) {
    if (g.kind === 'message') {
      rows.push({kind: 'message', key: keyOf(g.message), message: g.message});
      continue;
    }
    const keys = g.messages.map(keyOf);
    if (!keys.some(k => expanded.has(k))) {
      rows.push({kind: 'collapsed', key: `g${keys[0]}`, messages: g.messages});
      continue;
    }
    g.messages.forEach((message, i) => rows.push({kind: 'message', key: keys[i], message, grouped: true}));
    rows.push({kind: 'expanded', key: `h${keys[0]}`, messages: g.messages});
  }
  return rows;
}

/** A day needs this many transaction alerts before it gets a summary line. */
export const SUMMARY_MIN = 2;

/**
 * Adds a money summary ("Today · 2 debits ₹2,450 · 1 credit ₹500") above each day that has {@link SUMMARY_MIN} or more
 * transactions. Rows are newest first and the list is inverted, so the summary goes after the day's oldest row.
 */
export function withDaySummaries(rows: readonly Row[], notes: ReadonlyMap<string, TxnNote>, now = Date.now()): Row[] {
  if (!notes.size) return rows as Row[];
  const out: Row[] = [];
  let day: string | null = null, dayTs = 0, dayNotes: TxnNote[] = [];
  const flush = () => {
    if (day !== null && dayNotes.length >= SUMMARY_MIN) {
      out.push({kind: 'summary', key: `d${day}`, day: dayLabel(dayTs, now), text: summarize(dayNotes)});
    }
    dayNotes = [];
  };
  for (const r of rows) {
    if (r.kind === 'summary') continue;
    const m = r.kind === 'message' ? r.message : r.messages[0];
    const k = dayKey(m.date);
    if (k !== day) { flush(); day = k; dayTs = m.date; }
    out.push(r);
    if (r.kind === 'message') {
      const n = notes.get(r.key);
      if (n) dayNotes.push(n);
    }
  }
  flush();
  return out;
}
