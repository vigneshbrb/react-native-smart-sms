import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ThreadScreen} from '../src/screens/Thread';
import NativeMessages from '../src/native/NativeMessages';
import {OTP_TTL_MS} from '../src/util/otp';

jest.mock('react-native-safe-area-context', () => {
  const insets = {top: 0, bottom: 0, left: 0, right: 0};
  return {
    useSafeAreaInsets: () => insets,
    SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
    SafeAreaInsetsContext: {Consumer: ({children}: {children: (i: typeof insets) => React.ReactNode}) => children(insets)},
  };
});
jest.mock('@shopify/flash-list', () => ({FlashList: () => null}));

const NOW = 1_800_000_000_000;
beforeEach(() => jest.useFakeTimers({now: NOW}));
afterEach(() => jest.useRealTimers());

it('drops the "Copy code" suggestion when the OTP expires', async () => {
  (NativeMessages as jest.Mocked<typeof NativeMessages>).getMessages.mockResolvedValue([{
    id: 1, threadId: 1, address: 'AX-HDFCBK', body: 'Your OTP is 123456', date: NOW - OTP_TTL_MS + 5_000, type: 1, read: true,
    status: 0, isMms: false, state: 'received', images: [], otp: {code: '123456', start: 12, end: 18},
  }]);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <ThemeProvider>
        <ThreadScreen route={{params: {threadId: 1, address: 'AX-HDFCBK', name: 'HDFC Bank'}}} navigation={{goBack: () => {}, navigate: () => {}}} />
      </ThemeProvider>,
    );
  });
  const chip = () => r.root.findAll(n => n.props.children === 'Copy code' || n.props.label === 'Copy code');
  expect(chip().length).toBeGreaterThan(0);
  act(() => { jest.advanceTimersByTime(5_000); });
  expect(chip()).toHaveLength(0);
  act(() => r.unmount());
});
