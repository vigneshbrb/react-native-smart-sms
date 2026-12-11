import React from 'react';
import {PermissionsAndroid} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {DoNotDisturbScreen, RECOMMENDED_REPLIES} from '../src/screens/DoNotDisturb';
import {MessageBubble} from '../src/components/MessageBubble';
import NativeMessages from '../src/native/NativeMessages';
import type {DndSettings, Message} from '../src/data/types';

jest.mock('react-native-safe-area-context', () => {
  const insets = {top: 0, bottom: 0, left: 0, right: 0};
  return {
    useSafeAreaInsets: () => insets,
    SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
    SafeAreaInsetsContext: {Consumer: ({children}: {children: (i: typeof insets) => React.ReactNode}) => children(insets)},
  };
});

const native = NativeMessages as jest.Mocked<typeof NativeMessages>;

const base: DndSettings = {
  enabled: false, autoReply: false, message: RECOMMENDED_REPLIES[0], recipients: 'contacts', replyTo: [],
  replyAgainMinutes: 0, onlyAllowed: false, allowed: [],
};

async function open(settings: Partial<DndSettings> = {}, active = false) {
  native.getDnd.mockResolvedValue({active, config: JSON.stringify({...base, ...settings})} as never);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ThemeProvider><DoNotDisturbScreen navigation={{goBack: jest.fn()}} /></ThemeProvider>);
  });
  return r;
}

const byTestId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findAll(n => n.props.testID === id && typeof n.type !== 'string');
const press = async (r: ReactTestRenderer.ReactTestRenderer, id: string) => {
  await act(async () => byTestId(r, id)[0].props.onPress());
};
const saved = () => JSON.parse(native.setDnd.mock.calls.at(-1)![0]) as DndSettings;

describe('Do Not Disturb settings', () => {
  beforeEach(() => {
    native.setDnd.mockClear();
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  });

  it('is off by default and shows nothing else until switched on', async () => {
    const r = await open();
    expect(byTestId(r, 'dnd-autoReply')).toHaveLength(0);
    await press(r, 'dnd-enabled');
    expect(saved().enabled).toBe(true);
    expect(byTestId(r, 'dnd-autoReply').length).toBeGreaterThan(0);
    expect(saved().autoReply).toBe(false);
    expect(byTestId(r, 'dnd-message-0')).toHaveLength(0);
  });

  it('picks a recommended or custom message, recipients and repeat time', async () => {
    const r = await open({enabled: true, autoReply: true});
    await press(r, 'dnd-message-2');
    expect(saved().message).toBe('Driving, will reply when I stop.');

    await press(r, 'dnd-message-custom');
    await act(async () => byTestId(r, 'dnd-custom')[0].props.onChangeText('Back at 5'));
    expect(saved().message).toBe('Back at 5');

    await press(r, 'dnd-recipients-everyone');
    await press(r, 'dnd-repeat-60');
    expect(saved()).toMatchObject({recipients: 'everyone', replyAgainMinutes: 60});
  });

  it('gives radios a role, state and 48dp target', async () => {
    const r = await open({enabled: true, autoReply: true});
    const radio = r.root.find(n => n.props.testID === 'dnd-recipients-contacts' && n.props.accessibilityRole === 'radio' && !!n.props.style);
    expect(radio.props.accessibilityState).toEqual({checked: true});
    expect(radio.props.style.minHeight).toBeGreaterThanOrEqual(48);
  });

  it('adds and removes allowed contacts', async () => {
    jest.useFakeTimers();
    native.searchContacts.mockResolvedValue([{
      name: 'Asha', number: '+91 98765 43210', label: 'Mobile', photoUri: null, recent: false, contactId: 1,
      nameRanges: [], numberRanges: [],
    }] as never);
    const r = await open({enabled: true, onlyAllowed: true});
    await press(r, 'dnd-allowed-add');
    await act(async () => { jest.advanceTimersByTime(10); });
    await press(r, 'suggestion-+91 98765 43210');
    expect(saved().allowed).toEqual([{name: 'Asha', number: '+91 98765 43210'}]);
    await press(r, 'dnd-allowed-remove-+91 98765 43210');
    expect(saved().allowed).toEqual([]);
    jest.useRealTimers();
  });

  it('opens the phone Do Not Disturb settings', async () => {
    const r = await open({}, true);
    await press(r, 'dnd-system');
    expect(native.openDndSettings).toHaveBeenCalled();
  });

  it('marks auto-replies in the conversation', async () => {
    const m: Message = {
      id: 1, threadId: 1, address: '+919876543210', body: RECOMMENDED_REPLIES[0], date: Date.now(), type: 2, read: true,
      status: -1, isMms: false, state: 'sent', images: [], autoReply: true,
    };
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(<ThemeProvider><MessageBubble message={m} onLongPress={() => {}} onRetry={() => {}} /></ThemeProvider>);
    });
    expect(JSON.stringify(r.toJSON())).toContain('Auto-reply · ');
    expect(r.root.findAll(n => String(n.props.accessibilityLabel).startsWith('You, auto-reply:')).length).toBeGreaterThan(0);
  });
});
