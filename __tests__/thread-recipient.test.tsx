import React from 'react';
import {TextInput} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ThreadScreen} from '../src/screens/Thread';
import NativeMessages from '../src/native/NativeMessages';

jest.mock('react-native-safe-area-context', () => {
  const insets = {top: 0, bottom: 0, left: 0, right: 0};
  return {
    useSafeAreaInsets: () => insets,
    SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
    SafeAreaInsetsContext: {Consumer: ({children}: {children: (i: typeof insets) => React.ReactNode}) => children(insets)},
  };
});

const native = NativeMessages as jest.Mocked<typeof NativeMessages>;
const REAL = '+919000000001';
const OTHER = '+919999999999';

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => jest.runOnlyPendingTimers());
  jest.useRealTimers();
});

// Another app can open smartsms://thread/<id>?address=<anything>. The reply must still go to the conversation.
it('replies to the number of the conversation, not the one in the link', async () => {
  native.getConversation.mockResolvedValue({
    threadId: 5, address: REAL, name: 'Asha', photoUri: null, snippet: 'hi', date: 1, unread: 0,
    category: 'PERSONAL', lastType: 1, threadIds: [5], senders: [REAL],
  });
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(
      <ThemeProvider>
        <ThreadScreen route={{params: {threadId: 5, address: OTHER, name: OTHER}}}
          navigation={{goBack: jest.fn(), navigate: jest.fn()}} />
      </ThemeProvider>,
    );
  });
  await act(async () => r.root.findByType(TextInput).props.onChangeText('on my way'));
  const send = r.root.findAll(n => /^Send( with|$)/.test(n.props.accessibilityLabel ?? '') && !!n.props.onPress)[0];
  await act(async () => send.props.onPress());
  expect(native.send).toHaveBeenCalledWith(REAL, 'on my way');
  act(() => r.unmount());
});
