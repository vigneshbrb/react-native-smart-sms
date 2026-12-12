import type {Message} from '../src/data/types';
import {analyzeTxns, compareTxns, dayLabel, DUPLICATE_WINDOW_MS, formatAmount, parseTxn, summarize, txnOf} from '../src/util/money';

let nextId = 1;
const T0 = 1_800_000_000_000;
const msg = (body: string, minutesAgo = 0, extra: Partial<Message> = {}): Message => ({
  id: nextId++, threadId: 1, address: 'AX-HDFCBK', body, date: T0 - minutesAgo * 60_000, type: 1, read: true, status: 0,
  isMms: false, state: 'received', images: [], ...extra,
});
const key = (m: Message) => `s${m.id}`;

describe('parseTxn', () => {
  it('reads a bank debit alert', () => {
    expect(parseTxn('Rs.1,250.00 debited from A/c XX1234 on 12-Dec-26 to VPA swiggy@icici. UPI Ref 634512987123. Avl Bal Rs.45,210.11. Not you? Call 18002586161'))
      .toEqual({direction: 'debit', amount: 1250, currency: 'INR', account: '1234', merchant: 'swiggy@icici', ref: '634512987123', balance: 45210.11, reversal: false});
  });

  it('reads a card spend with the merchant after "at"', () => {
    expect(parseTxn('INR 799.00 spent on HDFC Bank Card x4321 at AMAZON PAY on 2026-12-12:10:42:11. Avl Lmt: INR 49,201.00. Not you? Never share your OTP'))
      .toMatchObject({direction: 'debit', amount: 799, account: '4321', merchant: 'amazon pay'});
  });

  it('reads credits, the balance never counting as the amount', () => {
    expect(parseTxn('Your A/c XX9876 is credited with INR 25,000.00 on 01-Dec-26 by NEFT from ACME CORP. Avl Bal: INR 1,02,500.00'))
      .toMatchObject({direction: 'credit', amount: 25000, account: '9876', balance: 102500, reversal: false});
    expect(parseTxn('Avl Bal Rs 9,000 after Rs.500 credited to A/c XX9876')).toMatchObject({amount: 500, balance: 9000});
  });

  it('treats refunds and reversals as credits', () => {
    expect(parseTxn('Rs 1,250 reversed to your A/c XX1234 for failed UPI txn Ref 634512987123')).toMatchObject({direction: 'credit', reversal: true, amount: 1250, ref: '634512987123'});
    expect(parseTxn('Refund of Rs.1,250.00 credited to A/c XX1234 from SWIGGY on 13-Dec-26')).toMatchObject({direction: 'credit', reversal: true, amount: 1250});
  });

  it('reads UPI "sent" alerts and foreign currency', () => {
    expect(parseTxn('Sent Rs.300.00 from Kotak Bank AC X5555 to rahul@okaxis on 12-12-26. UPI Ref 112233445566')).toMatchObject({direction: 'debit', amount: 300, account: '5555', merchant: 'rahul@okaxis'});
    expect(parseTxn('USD 12.99 spent on card XX4321 at NETFLIX.COM')).toMatchObject({currency: 'USD', amount: 12.99});
  });

  it('ignores messages where no money moved', () => {
    for (const body of [
      'Rs.500 will be debited from A/c XX1234 on 15-Dec for your SIP',
      'Your credit card statement is ready. Total due Rs.12,400, pay by 20-Dec-26',
      'rahul@okaxis is requesting Rs.200. Approve in your UPI app',
      'Txn of Rs.2,000 on card XX4321 declined due to insufficient balance',
      'Get cashback up to Rs.100 on bill payments this week!',
      'Your OTP is 123456',
      'Thanks for banking with us',
    ]) expect([body, parseTxn(body)]).toEqual([body, null]);
  });
});

describe('txnOf', () => {
  it('skips OTP, outgoing and MMS messages', () => {
    const body = 'Rs.500 debited from A/c XX1234';
    expect(txnOf(msg(body))).not.toBeNull();
    expect(txnOf(msg(body, 0, {otp: {code: '1', start: 0, end: 1}}))).toBeNull();
    expect(txnOf(msg(body, 0, {type: 2}))).toBeNull();
    expect(txnOf(msg(body, 0, {isMms: true}))).toBeNull();
  });
});

describe('compareTxns', () => {
  const p = (b: string) => parseTxn(b)!;
  it('calls the same reference a resend, a different one a duplicate', () => {
    const a = p('Rs.500 debited from A/c XX1234 to SWIGGY. Ref 111111');
    expect(compareTxns(a, 0, p('Rs.500 debited from A/c XX1234 to SWIGGY. Ref 111111'), 60_000)).toBe('resent');
    expect(compareTxns(a, 0, p('Rs.500 debited from A/c XX1234 to SWIGGY. Ref 222222'), 60_000)).toBe('duplicate');
  });

  it('uses the balance: unchanged is a resend, moved twice is a duplicate', () => {
    const a = p('Rs.500 debited from A/c XX1234. Avl Bal Rs.10,000');
    expect(compareTxns(a, 0, p('Rs.500 debited from A/c XX1234. Avl Bal Rs.10,000'), 60_000)).toBe('resent');
    expect(compareTxns(a, 0, p('Rs.500 debited from A/c XX1234. Avl Bal Rs.9,500'), 60_000)).toBe('duplicate');
    expect(compareTxns(a, 0, p('Rs.500 debited from A/c XX1234. Avl Bal Rs.7,200'), 60_000)).toBeNull(); // other spends in between
  });

  it('flags identical alerts with nothing to tell them apart, to be safe', () => {
    const a = p('Rs.500 debited from A/c XX1234 at SWIGGY');
    expect(compareTxns(a, 0, a, 120_000)).toBe('duplicate');
    expect(compareTxns(a, 0, a, DUPLICATE_WINDOW_MS + 1)).toBeNull();
  });

  it('never links different amounts, directions, accounts or merchants', () => {
    const a = p('Rs.500 debited from A/c XX1234 at SWIGGY');
    expect(compareTxns(a, 0, p('Rs.501 debited from A/c XX1234 at SWIGGY'), 1)).toBeNull();
    expect(compareTxns(a, 0, p('Rs.500 credited to A/c XX1234'), 1)).toBeNull();
    expect(compareTxns(a, 0, p('Rs.500 debited from A/c XX9999 at SWIGGY'), 1)).toBeNull();
    expect(compareTxns(a, 0, p('Rs.500 debited from A/c XX1234 at ZOMATO'), 1)).toBeNull();
  });
});

describe('analyzeTxns', () => {
  it('links a double debit both ways', () => {
    const older = msg('Rs.500 debited from A/c XX1234 at SWIGGY. Ref 111111', 5);
    const newer = msg('Rs.500 debited from A/c XX1234 at SWIGGY. Ref 222222', 2);
    const notes = analyzeTxns([newer, older], key);
    expect(notes.get(key(newer))!.duplicates).toEqual([key(older)]);
    expect(notes.get(key(older))!.duplicates).toEqual([key(newer)]);
  });

  it('marks a resend and does not call it a duplicate', () => {
    const first = msg('Rs.500 debited from A/c XX1234. Ref 111111', 5);
    const again = msg('Rs.500 debited from A/c XX1234. Ref 111111', 4);
    const notes = analyzeTxns([again, first], key);
    expect(notes.get(key(again))).toMatchObject({resentOf: key(first), duplicates: []});
    expect(notes.get(key(first))!.duplicates).toEqual([]);
  });

  it('pairs a debit with its refund', () => {
    const debit = msg('Rs.1,250.00 debited from A/c XX1234 at SWIGGY', 60 * 24);
    const refund = msg('Refund of Rs.1,250.00 credited to A/c XX1234 from SWIGGY', 10);
    const notes = analyzeTxns([refund, debit], key);
    expect(notes.get(key(debit))!.reversedBy).toBe(key(refund));
    expect(notes.get(key(refund))!.reverses).toBe(key(debit));
  });

  it('leaves unrelated messages out and is fast on long threads', () => {
    const list = Array.from({length: 3000}, (_, i) => (i % 2
      ? msg(`Rs.${i}.00 debited from A/c XX1234 at SHOP${i}. Ref ${100000 + i}`, i)
      : msg('Your parcel is out for delivery today', i)));
    const t = Date.now();
    const notes = analyzeTxns(list, key);
    expect(Date.now() - t).toBeLessThan(500);
    expect(notes.size).toBe(1500);
    expect([...notes.values()].every(n => !n.duplicates.length && !n.resentOf)).toBe(true);
  });
});

describe('formatting', () => {
  it('formats amounts with Indian grouping for rupees', () => {
    expect(formatAmount(2450)).toBe('₹2,450');
    expect(formatAmount(125000.5)).toBe('₹1,25,000.50');
    expect(formatAmount(999)).toBe('₹999');
    expect(formatAmount(1234567, 'USD')).toBe('$1,234,567');
  });

  it('summarizes a day, counting a resent alert once', () => {
    const list = [
      msg('Rs.500 debited from A/c XX1234. Ref 1111111', 1),
      msg('Rs.500 debited from A/c XX1234. Ref 1111111', 2),
      msg('Rs.1,950 debited from A/c XX1234 at ZOMATO', 3),
      msg('Rs.500 credited to A/c XX1234 from RAHUL', 4),
    ];
    expect(summarize([...analyzeTxns(list, key).values()])).toBe('2 debits ₹2,450 · 1 credit ₹500');
  });

  it('labels days', () => {
    const now = new Date(2026, 11, 12, 15).getTime();
    expect(dayLabel(new Date(2026, 11, 12, 1).getTime(), now)).toBe('Today');
    expect(dayLabel(new Date(2026, 11, 11, 23).getTime(), now)).toBe('Yesterday');
    expect(dayLabel(new Date(2026, 11, 5).getTime(), now)).toBe('Sat, 5 Dec');
    expect(dayLabel(new Date(2025, 0, 1).getTime(), now)).toBe('Wed, 1 Jan 2025');
  });
});
