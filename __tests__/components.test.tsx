import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ConversationRow} from '../src/components/ConversationRow';
import {CategoryChips} from '../src/components/CategoryChips';
import type {Thread} from '../src/data/types';
import {EmptyState} from '../src/components/EmptyState';
import {Avatar} from '../src/components/Avatar';
import {CATEGORY_TONES} from '../src/theme/tokens';
import {MessageBubble} from '../src/components/MessageBubble';
import {OTP_TTL_MS} from '../src/util/otp';
import type {Message} from '../src/data/types';

const thread: Thread = {
  threadId: 1, address: '+919876543210', name: 'Asha', photoUri: null, snippet: 'Are you coming?',
  date: Date.now(), unread: 2, category: 'PERSONAL', lastType: 1, threadIds: [1], senders: ['+919876543210'],
};

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>);
  });
  return r;
}

describe('accessibility', () => {
  it('conversation row announces sender, preview, time and unread state', () => {
    const r = render(<ConversationRow thread={thread} onPress={() => {}} onLongPress={() => {}} />);
    const btn = r.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string');
    expect(btn.props.accessibilityLabel).toMatch(/Asha\. Are you coming\?\. .+\. 2 unread/);
  });

  it('grouped conversation row says how many senders it merges', () => {
    const group: Thread = {...thread, name: 'HDFC Bank', address: 'JD-HDFCBK-S', threadIds: [4, 7, 9], senders: ['JD-HDFCBK-S', 'VD-HDFCBK-S', 'AX-HDFCBK']};
    const r = render(<ConversationRow thread={group} onPress={() => {}} onLongPress={() => {}} />);
    const btn = r.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string');
    expect(btn.props.accessibilityLabel).toMatch(/^HDFC Bank, 3 senders\. /);
    expect(r.root.findAll(n => n.props.testID === 'sender-count').length).toBeGreaterThan(0);
  });

  it('category chips start with All and expose tab state', () => {
    const r = render(<CategoryChips value="ALL" onChange={() => {}} counts={[{category: 'OTP', total: 3, unread: 1}]} />);
    const tabs = r.root.findAll(n => n.props.accessibilityRole === 'tab' && n.props.testID && n.props.accessibilityState);
    expect(tabs[0].props.testID).toBe('chip-ALL');
    expect(tabs[0].props.accessibilityState).toEqual({selected: true});
    expect(tabs.find(t => t.props.testID === 'chip-OTP')!.props.accessibilityLabel).toBe('OTP, 1 unread');
  });

  it('conversation row names the category for TalkBack and shows its tag in the All tab', () => {
    const r = render(<ConversationRow thread={thread} showCategory onPress={() => {}} onLongPress={() => {}} />);
    const btn = r.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string');
    expect(btn.props.accessibilityLabel).toMatch(/2 unread\. Personal$/);
    expect(r.root.findAll(n => n.props.testID === 'tag-PERSONAL').length).toBeGreaterThan(0);
  });

  it('hides the category tag inside a category tab, but always flags spam', () => {
    const plain = render(<ConversationRow thread={thread} onPress={() => {}} onLongPress={() => {}} />);
    expect(plain.root.findAll(n => n.props.testID === 'tag-PERSONAL')).toHaveLength(0);
    const spam = render(<ConversationRow thread={{...thread, category: 'SPAM'}} onPress={() => {}} onLongPress={() => {}} />);
    expect(spam.root.findAll(n => n.props.testID === 'tag-SPAM').length).toBeGreaterThan(0);
    const btn = spam.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string');
    expect(btn.props.accessibilityLabel).toMatch(/^Asha\. Spam\. /);
  });

  it('category chips fill the selected chip with the category container color', () => {
    const r = render(<CategoryChips value="OTP" onChange={() => {}} counts={[]} />);
    const otp = r.root.findAll(n => n.props.testID === 'chip-OTP' && n.props.accessibilityState)[0];
    expect(otp.props.accessibilityState).toEqual({selected: true});
    const filled = otp.findAll(n => JSON.stringify(n.props.style ?? null).includes(CATEGORY_TONES.light.OTP.container));
    expect(filled.length).toBeGreaterThan(0);
  });

  it('category chips have a 48dp touch target', () => {
    const r = render(<CategoryChips value="ALL" onChange={() => {}} counts={[]} />);
    const tab = r.root.findAll(n => n.props.testID === 'chip-PERSONAL' && n.props.accessibilityState)[0];
    const flat = Object.assign({}, ...([tab.props.style].flat(Infinity) as object[]).filter(Boolean));
    expect(flat.minHeight).toBeGreaterThanOrEqual(48);
  });

  it('business sender avatar uses the category color and icon', () => {
    const r = render(<Avatar name="AX-HDFCBK" address="AX-HDFCBK" photoUri={null} category="TRANSACTIONS" />);
    const circle = r.root.findAll(n => n.props.style && JSON.stringify(n.props.style).includes(CATEGORY_TONES.light.TRANSACTIONS.container));
    expect(circle.length).toBeGreaterThan(0);
  });

  it('empty state reads as one TalkBack stop with title and help', () => {
    const r = render(<EmptyState icon="key" category="OTP" title="No OTPs" body="Verification codes, ready to copy." testID="empty" />);
    const box = r.root.find(n => n.props.testID === 'empty' && n.props.accessible);
    expect(box.props.accessibilityLabel).toBe('No OTPs. Verification codes, ready to copy.');
  });
});

describe('OTP in a chat bubble', () => {
  const NOW = 1_800_000_000_000;
  const body = 'Your OTP is 123456';
  const otpMessage = (date: number): Message => ({
    id: 1, threadId: 1, address: 'AX-HDFCBK', body, date, type: 1, read: true, status: 0,
    isMms: false, state: 'received', images: [], otp: {code: '123456', start: 12, end: 18},
  });
  const bubble = (date: number) => render(<MessageBubble message={otpMessage(date)} onLongPress={() => {}} onRetry={() => {}} />);
  const copyButtons = (r: ReactTestRenderer.ReactTestRenderer) =>
    r.root.findAll(n => n.props.accessibilityLabel === 'Copy code 123456');
  const tappableCode = (r: ReactTestRenderer.ReactTestRenderer) =>
    r.root.findAll(n => String(n.props.accessibilityLabel).startsWith('One-time password'));

  beforeEach(() => jest.useFakeTimers({now: NOW}));
  afterEach(() => jest.useRealTimers());

  it('offers a 48dp Copy button and an emphasised code while fresh, with no OTP category color', () => {
    const r = bubble(NOW - 60_000);
    expect(copyButtons(r).length).toBeGreaterThan(0);
    expect(tappableCode(r).length).toBeGreaterThan(0);
    const tree = JSON.stringify(r.toJSON());
    expect(tree).toContain('"minHeight":48');
    expect(tree).toContain('"fontWeight":"700"');
    for (const tone of [CATEGORY_TONES.light.OTP, CATEGORY_TONES.dark.OTP]) {
      expect(tree).not.toContain(tone.container);
      expect(tree).not.toContain(tone.onContainer);
    }
    act(() => r.unmount());
  });

  it('shows an expired code as plain text', () => {
    const r = bubble(NOW - OTP_TTL_MS);
    expect(copyButtons(r)).toHaveLength(0);
    expect(tappableCode(r)).toHaveLength(0);
    expect(JSON.stringify(r.toJSON())).toContain(body);
  });

  it('removes the button by itself when the window passes, using one timer', () => {
    const r = bubble(NOW - OTP_TTL_MS + 5_000);
    act(() => { jest.advanceTimersByTime(4_999); });
    expect(copyButtons(r).length).toBeGreaterThan(0);
    act(() => { jest.advanceTimersByTime(1); });
    expect(copyButtons(r)).toHaveLength(0);
    expect(tappableCode(r)).toHaveLength(0);
  });

  it('uses the same validity window as the native OtpCache', () => {
    const {readFileSync} = require('fs') as {readFileSync: (path: string, encoding: 'utf8') => string};
    const kotlin = readFileSync('android/app/src/main/java/app/smartsms/core/OtpCache.kt', 'utf8');
    const factors = kotlin.match(/const val TTL_MS = ([\d *]+)L/)![1].split('*').map(Number);
    expect(factors.reduce((a, b) => a * b)).toBe(OTP_TTL_MS);
  });
});
