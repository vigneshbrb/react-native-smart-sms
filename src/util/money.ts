import type {Message} from '../data/types';

/**
 * Money movements in bank and payment alerts.
 *
 * A transaction alert is a record: every one counts, so it is never folded into a "similar" group. Instead the
 * conversation checks transactions against each other:
 * - Resent: the bank sent the same alert twice (same reference number, or the balance did not change).
 * - Possible duplicate: the same amount moved twice within {@link DUPLICATE_WINDOW_MS} on the same account and
 *   merchant, and nothing shows it is a resend (different references, or the balance moved both times).
 * - Reversed: a debit followed by a refund or reversal of the same amount within {@link REVERSAL_WINDOW_MS}.
 * The same rules run natively for the "debited again" notification warning (Transactions.kt); keep them in step.
 */

export type Direction = 'debit' | 'credit';
export type Txn = {
  direction: Direction;
  amount: number;
  /** "INR", "USD", "EUR" or "GBP". */
  currency: string;
  /** Last digits of the masked account or card, e.g. "1234". */
  account?: string;
  /** Lowercased payee or payer, e.g. "swiggy", "abc@okhdfc". */
  merchant?: string;
  /** Lowercased reference / UPI / UTR number. */
  ref?: string;
  /** Available balance after the transaction. */
  balance?: number;
  /** A refund or reversal of an earlier debit. */
  reversal: boolean;
};

export const DUPLICATE_WINDOW_MS = 30 * 60_000;
export const REVERSAL_WINDOW_MS = 7 * 24 * 60 * 60_000;
/** Balances in alerts are rounded to paise; allow for that when comparing them. */
const EPS = 0.011;

const CURRENCY: [RegExp, string][] = [[/^(?:rs|inr|₹)/i, 'INR'], [/^(?:usd|\$)/i, 'USD'], [/^(?:eur|€)/i, 'EUR'], [/^(?:gbp|£)/i, 'GBP']];
const AMOUNT = /(rs\.?|inr|₹|usd|\$|eur|€|gbp|£)\s*([\d,]*\d(?:\.\d+)?)/gi;
const NUM = '([\\d,]*\\d(?:\\.\\d+)?)';
const BALANCE = new RegExp(`\\b(?:avl|avbl|available|avail|aval|clr|closing|total)?\\.?\\s*bal(?:ance)?\\b[^\\d]{0,20}?${NUM}`, 'i');
const REF = /\b(?:upi\s*ref|ref(?:erence)?|utr|rrn|txn\s*id|transaction\s*id|imps\s*ref)(?:\s*(?:no|number|id))?\.?[\s:#-]*([a-z0-9]*\d[a-z0-9]*)/i;
const ACCOUNT = /(?:\b[x*]+|\*+)(\d{3,6})\b|\b(?:a\/c|acct|account|card)\s*(?:no\.?\s*)?(?:ending\s*(?:with\s*)?)?(\d{4})\b/i;
// Payee: "at SWIGGY", "to VPA abc@okhdfc", "towards Electricity", "by RAHUL", "from JOHN" (credits only).
const MERCHANT = /\b(?:at|to|towards|by|from|info:?)\s+(?:vpa\s+|merchant\s+)?([a-z][\w&@.'/-]*(?:\s+[a-z][\w&@.'-]*){0,3}?)(?=\s+(?:on|at|via|ref|txn|upi|avl|avbl|for|with|using|thru|through|and|is|has|bal|not)\b|[,;]|\.(?:\s|$)|\s*$)/i;
const NOT_MERCHANT = /^(?:a\/c|acct|account|card|your|you|the|bank|upi|imps|neft|rtgs|vpa|beneficiary|rs|inr|avl|avbl|bal)\b/i;

// Debit verbs win over credit ones ("Rs 500 debited from A/c XX12 and credited to abc@upi" is a debit to you).
const REVERSAL = /\b(?:refund(?:ed)?|revers(?:ed|al)|chargeback)\b/i;
const DEBIT = /\b(?:debited|spent|withdrawn|withdrawal|deducted|paid|sent|charged|purchase|txn of|transaction of|transferred to|used for|dr\b)/i;
const CREDIT = /\b(?:credited|received|deposited|added to|cr\b)/i;
// Reminders, requests and offers name an amount but nothing moved (yet).
const NOT_YET = /\b(?:will be|would be|to be|shall be|due|requested|request(?:ing)? money|collect request|is requesting|scheduled|upcoming|reminder|get cashback|win|offer|eligible|pre-?approved|minimum amount|min amt)\b/i;
// A failed payment moved nothing, unless this alert is the money coming back ("reversed for failed txn").
const FAILED = /\b(?:failed|declined|unsuccessful|could not|insufficient)\b/i;

const num = (s: string) => Number(s.replace(/,/g, ''));

/** The transaction an alert reports, or null when it does not report money that moved. */
export function parseTxn(body: string): Txn | null {
  if (!body || NOT_YET.test(body)) return null;
  const reversal = REVERSAL.test(body);
  if (!reversal && FAILED.test(body)) return null;
  const direction: Direction | null = reversal ? 'credit' : DEBIT.test(body) ? 'debit' : CREDIT.test(body) ? 'credit' : null;
  if (!direction) return null;

  // The first amount that is not the balance.
  const bal = BALANCE.exec(body);
  const balStart = bal ? bal.index + bal[0].length - bal[1].length : -1;
  let amount: number | undefined, currency = 'INR';
  for (const m of body.matchAll(AMOUNT)) {
    if (m.index! + m[0].length - m[2].length === balStart) continue;
    amount = num(m[2]);
    currency = CURRENCY.find(([re]) => re.test(m[1]))?.[1] ?? 'INR';
    break;
  }
  if (amount === undefined || !(amount > 0)) return null;

  const acct = ACCOUNT.exec(body);
  const ref = REF.exec(body);
  const merchant = merchantOf(body, direction);
  return {
    direction, amount, currency, reversal,
    account: acct ? (acct[1] ?? acct[2]).slice(-4) : undefined,
    merchant,
    ref: ref ? ref[1].toLowerCase() : undefined,
    balance: bal ? num(bal[1]) : undefined,
  };
}

function merchantOf(body: string, direction: Direction): string | undefined {
  const re = new RegExp(MERCHANT.source, 'gi');
  for (const m of body.matchAll(re)) {
    const word = m[0].trim().split(/\s+/)[0].toLowerCase().replace(/:$/, '');
    if (word === 'from' && direction === 'debit') continue; // "debited from A/c ..." is your account
    const name = m[1].replace(/[.'-]+$/, '').trim();
    if (!name || NOT_MERCHANT.test(name) || /^\d/.test(name)) continue;
    return name.toLowerCase();
  }
  return undefined;
}

/** What the conversation knows about one transaction message. Keys are message keys. */
export type TxnNote = {
  txn: Txn;
  /** Older and newer messages that may be the same money moving twice. */
  duplicates: string[];
  /** The earlier alert this one repeats. */
  resentOf?: string;
  /** The refund or reversal that undid this debit. */
  reversedBy?: string;
  /** The debit this refund or reversal undoes. */
  reverses?: string;
};

type Item = {key: string; m: Message; t: Txn};

const sameAccount = (a: Txn, b: Txn) => !a.account || !b.account || a.account === b.account;
const sameMerchant = (a: Txn, b: Txn) => !a.merchant || !b.merchant || a.merchant === b.merchant;
const near = (x: number, y: number) => Math.abs(x - y) < EPS;

/**
 * How [newer] relates to [older] when both move the same amount the same way: 'resent' (the same event alerted
 * twice), 'duplicate' (possibly the money moved twice) or null (unrelated).
 */
export function compareTxns(older: Txn, olderDate: number, newer: Txn, newerDate: number): 'resent' | 'duplicate' | null {
  if (older.direction !== newer.direction || older.currency !== newer.currency || !near(older.amount, newer.amount)) return null;
  if (!sameAccount(older, newer) || !sameMerchant(older, newer)) return null;
  if (older.ref && newer.ref) return older.ref === newer.ref ? 'resent' : newerDate - olderDate <= DUPLICATE_WINDOW_MS ? 'duplicate' : null;
  if (older.balance !== undefined && newer.balance !== undefined) {
    if (near(older.balance, newer.balance)) return 'resent';
    // The balance moved by the amount again: the money moved twice.
    const moved = newer.direction === 'debit' ? older.balance - newer.balance : newer.balance - older.balance;
    if (near(moved, newer.amount) && newerDate - olderDate <= DUPLICATE_WINDOW_MS) return 'duplicate';
    return null;
  }
  return newerDate - olderDate <= DUPLICATE_WINDOW_MS ? 'duplicate' : null;
}

/**
 * Parses the incoming messages of a machine conversation and links repeats, duplicates and reversals.
 * [messages] are newest first, as the thread list holds them. O(n × transactions in the window).
 */
export function analyzeTxns(messages: readonly Message[], keyOf: (m: Message) => string): Map<string, TxnNote> {
  const notes = new Map<string, TxnNote>();
  const items: Item[] = [];
  for (const m of messages) {
    const t = txnOf(m);
    if (!t) continue;
    const key = keyOf(m);
    items.push({key, m, t});
    notes.set(key, {txn: t, duplicates: []});
  }
  // Oldest first, so each transaction is compared with the earlier ones.
  items.reverse();
  for (let i = 0; i < items.length; i++) {
    const cur = items[i];
    const note = notes.get(cur.key)!;
    for (let j = i - 1; j >= 0; j--) {
      const prev = items[j];
      const gap = cur.m.date - prev.m.date;
      if (gap > REVERSAL_WINDOW_MS) break;
      const prevNote = notes.get(prev.key)!;
      if (cur.t.reversal && prev.t.direction === 'debit' && !note.reverses && !prevNote.reversedBy
        && cur.t.currency === prev.t.currency && near(cur.t.amount, prev.t.amount) && sameAccount(cur.t, prev.t)) {
        note.reverses = prev.key;
        prevNote.reversedBy = cur.key;
        continue;
      }
      if (gap > DUPLICATE_WINDOW_MS && !(cur.t.ref && prev.t.ref && cur.t.ref === prev.t.ref)) continue;
      if (note.resentOf) continue;
      const rel = compareTxns(prev.t, prev.m.date, cur.t, cur.m.date);
      if (rel === 'resent') note.resentOf = prevNote.resentOf ?? prev.key;
      else if (rel === 'duplicate' && !prevNote.resentOf) {
        note.duplicates.push(prev.key);
        prevNote.duplicates.push(cur.key);
      }
    }
  }
  return notes;
}

// Parsed per body: re-analysis after a new message only parses the new ones.
const cache = new Map<string, Txn | null>();
const CACHE_MAX = 5000;

/** The transaction an incoming SMS reports (never OTPs, outgoing messages or MMS). */
export function txnOf(m: Message): Txn | null {
  if (m.type !== 1 || m.isMms || m.otp || !m.body) return null;
  let t = cache.get(m.body);
  if (t === undefined) {
    t = parseTxn(m.body);
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(m.body, t);
  }
  return t;
}

/** 2450 → "₹2,450", 125000.5 → "₹1,25,000.50" (Indian digit grouping for rupees). */
export function formatAmount(amount: number, currency = 'INR'): string {
  const symbol = {INR: '₹', USD: '$', EUR: '€', GBP: '£'}[currency] ?? `${currency} `;
  const [int, frac] = (Math.round(amount * 100) / 100).toFixed(2).split('.');
  let grouped: string;
  if (currency === 'INR' && int.length > 3) {
    const head = int.slice(0, -3), tail = int.slice(-3);
    grouped = `${head.replace(/\B(?=(\d{2})+$)/g, ',')},${tail}`;
  } else {
    grouped = int.replace(/\B(?=(\d{3})+$)/g, ',');
  }
  return `${symbol}${grouped}${frac === '00' ? '' : `.${frac}`}`;
}

/** A day's money in one line: "3 debits ₹2,450 · 1 credit ₹500". Resent alerts are counted once. */
export function summarize(notes: readonly TxnNote[]): string {
  const parts: string[] = [];
  for (const dir of ['debit', 'credit'] as const) {
    const list = notes.filter(n => n.txn.direction === dir && !n.resentOf);
    if (!list.length) continue;
    const byCurrency = new Map<string, number>();
    for (const n of list) byCurrency.set(n.txn.currency, (byCurrency.get(n.txn.currency) ?? 0) + n.txn.amount);
    const sums = [...byCurrency].map(([c, a]) => formatAmount(a, c)).join(' + ');
    parts.push(`${list.length} ${dir}${list.length === 1 ? '' : 's'} ${sums}`);
  }
  return parts.join(' · ');
}

/** "Today", "Yesterday" or "Sat, 12 Dec" (with the year when it is not this year). */
export function dayLabel(ts: number, now = Date.now()): string {
  const d = new Date(ts), n = new Date(now);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(n) - start(d)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${wd}, ${d.getDate()} ${mo}${d.getFullYear() === n.getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}

export const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
