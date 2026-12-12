import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ThreadScreen} from '../src/screens/Thread';
import NativeMessages from '../src/native/NativeMessages';
import type {Message} from '../src/data/types';

jest.mock('react-native-safe-area-context', () => {
  const insets = {top: 0, bottom: 0, left: 0, right: 0};
  return {
    useSafeAreaInsets: () => insets,
    SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
    SafeAreaInsetsContext: {Consumer: ({children}: {children: (i: typeof insets) => React.ReactNode}) => children(insets)},
  };
});
// Render every row so the test sees what the list would show; scrollToIndex calls are recorded.
const mockScrolls: {index: number; key: string}[] = [];
type MockListProps = {data: unknown[]; renderItem: (i: {item: unknown; index: number}) => React.ReactNode; keyExtractor: (i: unknown) => string};
jest.mock('@shopify/flash-list', () => {
  const R = require('react');
  return {
    FlashList: R.forwardRef(({data, renderItem, keyExtractor}: MockListProps, ref: React.Ref<unknown>) => {
      R.useImperativeHandle(ref, () => ({scrollToIndex: ({index}: {index: number}) => mockScrolls.push({index, key: keyExtractor(data[index])})}));
      return R.createElement(R.Fragment, null, data.map((item, index) => R.createElement(R.Fragment, {key: keyExtractor(item)}, renderItem({item, index}))));
    }),
  };
});

beforeEach(() => jest.useFakeTimers({now: 1_800_000_000_000}));
afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

const alert = (id: number, body: string): Message => ({
  id, threadId: 1, address: 'AX-HDFCBK', body,
  date: 1_800_000_000_000 - id * 60_000, type: 1, read: true, status: 0, isMms: false, state: 'received', images: [],
});
const update = (id: number) => alert(id, `Your order OD${id}4429 is out for delivery, arriving by ${id} PM today`);

async function open(messages: Message[]) {
  (NativeMessages as jest.Mocked<typeof NativeMessages>).getMessages.mockResolvedValue(messages);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <ThemeProvider>
        <ThreadScreen route={{params: {threadId: 1, address: 'AX-HDFCBK', name: 'HDFC Bank'}}} navigation={{goBack: () => {}, navigate: () => {}}} />
      </ThemeProvider>,
    );
  });
  return r;
}

it('collapses similar alerts into one card that expands inline', async () => {
  const r = await open([update(1), update(2), update(3)]);
  const bubbles = () => [...new Set(r.root.findAll(n => typeof n.props.testID === 'string' && /^bubble-\d+$/.test(n.props.testID)).map(n => n.props.testID))];
  const toggle = () => r.root.find(n => n.props.accessibilityRole === 'button' && /similar/.test(n.props.accessibilityLabel ?? '') && n.props.onPress);
  expect(bubbles()).toEqual(['bubble-1']);
  expect(toggle().props.accessibilityLabel).toBe('Show 2 more similar messages');

  await act(async () => toggle().props.onPress());
  expect(bubbles()).toEqual(['bubble-1', 'bubble-2', 'bubble-3']);
  expect(toggle().props.accessibilityLabel).toBe('Hide 2 similar messages');

  await act(async () => toggle().props.onPress());
  expect(bubbles()).toEqual(['bubble-1']);
  act(() => r.unmount());
});

it('keeps every transaction visible and flags a possible double debit', async () => {
  const r = await open([
    alert(1, 'Rs.500.00 debited from A/c XX1234 at SWIGGY. UPI Ref 222222. Avl Bal Rs.9,000.00'),
    alert(2, 'Rs.500.00 debited from A/c XX1234 at SWIGGY. UPI Ref 111111. Avl Bal Rs.9,500.00'),
  ]);
  const ids = (re: RegExp) => [...new Set(r.root.findAll(n => typeof n.props.testID === 'string' && re.test(n.props.testID)).map(n => n.props.testID))];
  expect(ids(/^bubble-\d+$/)).toEqual(['bubble-1', 'bubble-2']);
  expect(r.root.findAll(n => /similar/.test(n.props.accessibilityLabel ?? ''))).toHaveLength(0);

  const warn = r.root.findAll(n => n.props.testID === 'txn-1-warn' && n.props.onPress)[0];
  expect(warn.props.accessibilityLabel).toBe('Possible duplicate debit: ₹500 moved twice. Shows the other alert.');
  expect(r.root.findAll(n => n.props.testID === 'txn-2-warn' && n.props.onPress)).toHaveLength(1);

  const summary = r.root.findAll(n => typeof n.props.testID === 'string' && n.props.testID.startsWith('summary-') && n.props.accessibilityLabel)[0];
  expect(summary.props.accessibilityLabel).toMatch(/: 2 debits ₹1,000$/);

  mockScrolls.length = 0;
  await act(async () => warn.props.onPress());
  expect(mockScrolls.map(s => s.key)).toEqual(['s2']);
  act(() => r.unmount());
});
