import type {Message} from '../src/data/types';
import {groupSimilar, isSimilar, jaccard, template, threadRows, withDaySummaries} from '../src/util/similar';
import {analyzeTxns} from '../src/util/money';

let nextId = 1;
const msg = (body: string, extra: Partial<Message> = {}): Message => ({
  id: nextId++, threadId: 1, address: 'AX-HDFCBK', body, date: 0, type: 1, read: true, status: 0,
  isMms: false, state: 'received', images: [], ...extra,
});
const key = (m: Message) => `s${m.id}`;
/** Shape of the grouping: a number for a lone message's body index, an array for a group. */
const shapeOf = (list: Message[], machine = true) =>
  groupSimilar(list, machine).map(g => (g.kind === 'message' ? list.indexOf(g.message) : g.messages.map(m => list.indexOf(m))));

describe('template', () => {
  it('masks amounts, accounts, dates, times and reference numbers', () => {
    expect(template('Rs.1,250.00 debited from A/c XX1234 on 12-Dec-26 at 10:42 PM. Ref no 634512987123. Not you? Call 18002586161'))
      .toBe('<amt> debited from a/c <acct> on <date> at <time> ref no <num> not you call <num>');
    expect(template('INR 500 credited to a/c **9876 on 03/11/2026')).toBe('<amt> credited to a/c <acct> on <date>');
    expect(template('Your order #OD4429 ships on Dec 14, 2026')).toBe('your order <num> ships on <date>');
  });

  it('masks the detected OTP span', () => {
    const body = 'Use 482913 to log in to Example. Valid 10 mins.';
    expect(template(body, {code: '482913', start: 4, end: 10})).toBe('use <otp> to log in to example valid <num> mins');
  });

  it('masks links', () => {
    expect(template('Flat 50% off! Shop now https://exmpl.co/a8Xk2')).toBe('flat <num> off shop now <url>');
  });
});

describe('jaccard', () => {
  it('is |A∩B| / |A∪B|', () => {
    expect(jaccard(new Set(['a', 'b', 'c']), new Set(['b', 'c', 'd']))).toBe(0.5);
    expect(jaccard(new Set(), new Set())).toBe(1);
  });
});

describe('isSimilar', () => {
  it('matches repeated alerts with different numbers', () => {
    expect(isSimilar(
      msg('Your order OD4429 is out for delivery, arriving by 5 PM on 12-Dec-26'),
      msg('Your order OD9981 is out for delivery, arriving by 7 PM on 14-Dec-26'),
    )).toBe(true);
  });

  it('never matches transaction alerts, even identical ones', () => {
    const body = 'Rs.500.00 debited from A/c XX1234 at SWIGGY on 12-Dec-26';
    expect(isSimilar(msg(body), msg(body))).toBe(false);
    expect(isSimilar(
      msg('Rs.1,250.00 debited from A/c XX1234 on 12-Dec-26. Avl Bal Rs.45,210.11'),
      msg('Rs.80.00 debited from A/c XX1234 on 10-Dec-26. Avl Bal Rs.46,460.11'),
    )).toBe(false);
  });

  it('matches near-identical promos with a changed word', () => {
    expect(isSimilar(
      msg('Mega sale! Flat 40% off on electronics this weekend only. Shop at exmpl.in/sale T&C apply'),
      msg('Mega sale! Flat 60% off on fashion this weekend only. Shop at exmpl.in/sale T&C apply'),
    )).toBe(true);
  });

  it('keeps a debit apart from an unrelated message of the same sender', () => {
    expect(isSimilar(
      msg('Rs.1,250.00 debited from A/c XX1234 on 12-Dec-26.'),
      msg('Your credit card statement for Nov is ready. Total due Rs.12,400, pay by 20-Dec-26.'),
    )).toBe(false);
  });

  it('never matches outgoing, MMS or very short messages', () => {
    expect(isSimilar(msg('Rs.5 debited from A/c XX1'), msg('Rs.9 debited from A/c XX1', {type: 2}))).toBe(false);
    expect(isSimilar(msg('Rs.5 debited from A/c XX1'), msg('Rs.9 debited from A/c XX1', {isMms: true}))).toBe(false);
    expect(isSimilar(msg('ok'), msg('ok'))).toBe(false);
  });

  it('needs equal templates in personal conversations', () => {
    const a = msg('Reached the station, will be home by 9');
    const b = msg('Reached the office, will be home by 10');
    expect(isSimilar(a, b, true)).toBe(true);
    expect(isSimilar(a, b, false)).toBe(false);
  });
});

describe('groupSimilar', () => {
  const debit = (n: number) => msg(`Rs.${n}.00 debited from A/c XX1234 on 1${n % 10}-Dec-26. Avl Bal Rs.${n * 7}.11`);
  const update = (n: number) => msg(`Your order OD${n}4429 is out for delivery, arriving by ${n} PM on 1${n % 10}-Dec-26`);
  const otp = (code: string) => msg(`${code} is your OTP for login. Do not share it with anyone.`, {otp: {code, start: 0, end: code.length}});

  it('groups a run of similar alerts where its newest message is', () => {
    const list = [update(1), update(2), update(3)];
    expect(shapeOf(list)).toEqual([[0, 1, 2]]);
  });

  it('groups OTPs from one sender', () => {
    expect(shapeOf([otp('111111'), otp('222222'), otp('333333')])).toEqual([[0, 1, 2]]);
  });

  it('leaves single messages and unrelated ones alone', () => {
    const list = [update(1), msg('Your credit card statement for Nov is ready, pay by 20-Dec-26.'), otp('123456')];
    expect(shapeOf(list)).toEqual([0, 1, 2]);
  });

  it('joins nearby similar messages across a couple of others', () => {
    const list = [update(1), otp('111111'), update(2), otp('222222'), update(3)];
    expect(shapeOf(list)).toEqual([[0, 2, 4], [1, 3]]);
  });

  it('does not join across more than MAX_GAP other messages', () => {
    const other = (s: string) => msg(`Your parcel ${s} is out for delivery today with our partner.`);
    const list = [update(1), other('a'), msg('Statement ready for card ending 1111, view in app now'), msg('Welcome to premium banking, your manager will call you'), update(2)];
    expect(shapeOf(list)).toEqual([0, 1, 2, 3, 4]);
  });

  it('never groups outgoing messages and lets a reply break a run', () => {
    const list = [update(1), msg('STOP', {type: 2}), update(2), update(3)];
    expect(shapeOf(list)).toEqual([0, 1, [2, 3]]);
    const mine = [msg('On my way, see you at 5', {type: 2}), msg('On my way, see you at 6', {type: 2})];
    expect(shapeOf(mine)).toEqual([0, 1]);
  });

  it('never groups transactions, and a transaction breaks a run', () => {
    expect(shapeOf([debit(1), debit(2), debit(3)])).toEqual([0, 1, 2]);
    const same = 'Rs.500.00 debited from A/c XX1234 at SWIGGY';
    expect(shapeOf([msg(same), msg(same)])).toEqual([0, 1]); // possibly charged twice: both stay in view
    // An OTP group may not hide a debit between its members.
    expect(shapeOf([otp('111111'), debit(5), otp('222222')])).toEqual([0, 1, 2]);
    expect(shapeOf([otp('111111'), otp('222222'), debit(5), otp('333333')])).toEqual([[0, 1], 2, 3]);
  });

  it('is conservative in personal conversations', () => {
    const person = {address: '+91 98765 43210'};
    const two = [msg('Happy birthday!! Have a great year ahead', person), msg('Happy birthday!! Have a great year ahead', person)];
    expect(shapeOf(two, false)).toEqual([0, 1]); // a pair stays as it is
    const near = [msg('Call me when you are free today', person), msg('Call me when you are back today', person), msg('Call me when you are free today', person)];
    expect(shapeOf(near, false)).toEqual([0, 1, 2]); // close is not enough, and no jumping over a message
    const three = [msg('Your cab is arriving in 2 mins', person), msg('Your cab is arriving in 5 mins', person), msg('Your cab is arriving in 9 mins', person)];
    expect(shapeOf(three, false)).toEqual([[0, 1, 2]]);
  });

  it('is fast on long threads', () => {
    const list = Array.from({length: 5000}, (_, i) => (i % 3 ? update(i) : msg(`Offer ${i}: get cashback on bill pay via app, code PAY${i}`)));
    const t = Date.now();
    const rows = groupSimilar(list, true);
    expect(Date.now() - t).toBeLessThan(500);
    expect(rows.reduce((n, g) => n + (g.kind === 'message' ? 1 : g.messages.length), 0)).toBe(5000);
  });
});

describe('threadRows', () => {
  const a = msg('Your order OD1 is out for delivery today');
  const b = msg('Your order OD2 is out for delivery today');
  const c = msg('Thanks for banking with us, have a nice day');
  const groups = groupSimilar([a, b, c], true);

  it('shows a collapsed card by default', () => {
    expect(threadRows(groups, new Set(), key).map(r => [r.kind, r.key])).toEqual([['collapsed', `gs${a.id}`], ['message', `s${c.id}`]]);
  });

  it('expands a group inline with its header above the oldest member', () => {
    expect(threadRows(groups, new Set([key(b)]), key).map(r => r.kind)).toEqual(['message', 'message', 'expanded', 'message']);
  });
});

describe('withDaySummaries', () => {
  const day = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
  const now = day(12, 20);
  const list = [
    msg('Rs.500 debited from A/c XX1234 at SWIGGY. Ref 1000001', {date: day(12, 18)}),
    msg('Your order OD7 is out for delivery today', {date: day(12, 17)}),
    msg('Rs.1,950 debited from A/c XX1234 at ZOMATO. Ref 1000002', {date: day(12, 9)}),
    msg('Rs.200 credited to A/c XX1234 from RAHUL', {date: day(11, 9)}),
  ];
  const notes = analyzeTxns(list, key);
  const rows = withDaySummaries(threadRows(groupSimilar(list, true), new Set(), key), notes, now);

  it('puts a summary above each day with two or more transactions', () => {
    expect(rows.map(r => (r.kind === 'summary' ? `${r.day}: ${r.text}` : r.key))).toEqual([
      key(list[0]), key(list[1]), key(list[2]), 'Today: 2 debits ₹2,450', key(list[3]),
    ]);
  });

  it('leaves conversations without transactions alone', () => {
    const plain = threadRows(groupSimilar([list[1]], true), new Set(), key);
    expect(withDaySummaries(plain, new Map(), now)).toBe(plain);
  });
});
