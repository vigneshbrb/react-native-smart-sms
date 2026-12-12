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
// Render every row so the test sees what the list would show.
jest.mock('@shopify/flash-list', () => ({
  FlashList: ({data, renderItem, keyExtractor}: {data: unknown[]; renderItem: (i: {item: unknown; index: number}) => React.ReactNode; keyExtractor: (i: unknown) => string}) => {
    const R = require('react');
    return R.createElement(R.Fragment, null, data.map((item, index) => R.createElement(R.Fragment, {key: keyExtractor(item)}, renderItem({item, index}))));
  },
}));

beforeEach(() => jest.useFakeTimers({now: 1_800_000_000_000}));
afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

const debit = (id: number, amount: number): Message => ({
  id, threadId: 1, address: 'AX-HDFCBK', body: `Rs.${amount}.00 debited from A/c XX1234 on 1${id}-Dec-26. Avl Bal Rs.${amount * 9}.00`,
  date: 1_800_000_000_000 - id * 60_000, type: 1, read: true, status: 0, isMms: false, state: 'received', images: [],
});

it('collapses similar alerts into one card that expands inline', async () => {
  (NativeMessages as jest.Mocked<typeof NativeMessages>).getMessages.mockResolvedValue([debit(1, 50), debit(2, 70), debit(3, 90)]);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <ThemeProvider>
        <ThreadScreen route={{params: {threadId: 1, address: 'AX-HDFCBK', name: 'HDFC Bank'}}} navigation={{goBack: () => {}, navigate: () => {}}} />
      </ThemeProvider>,
    );
  });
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
