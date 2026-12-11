import React from 'react';
import {PermissionsAndroid, Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {Compose} from '../src/screens/Compose';
import {MessageBubble} from '../src/components/MessageBubble';
import NativeMessages from '../src/native/NativeMessages';
import {simLabel, simNote, simTitle} from '../src/util/sims';
import type {Message, Sim, SimState} from '../src/data/types';

jest.mock('react-native-safe-area-context', () => {
  const insets = {top: 0, bottom: 0, left: 0, right: 0};
  return {
    useSafeAreaInsets: () => insets,
    SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
    SafeAreaInsetsContext: {Consumer: ({children}: {children: (i: typeof insets) => React.ReactNode}) => children(insets)},
  };
});

const native = NativeMessages as jest.Mocked<typeof NativeMessages>;

const airtel: Sim = {subId: 3, slot: 0, name: 'Airtel', carrier: 'airtel', number: '+91 90000 00001', color: '#D32F2F', status: 'READY'};
const jio: Sim = {subId: 7, slot: 1, name: 'SIM 2', carrier: 'Jio', number: '', color: '#0B57D0', status: 'READY'};

/** Mimics native: the pick wins when given, else [preferred]; an unready SIM is swapped for a ready one. */
function phone(sims: Sim[], preferred = sims[0]?.subId ?? -1) {
  native.getSims.mockImplementation((_t, _a, picked) => {
    const want = sims.find(s => s.subId === picked) ?? sims.find(s => s.subId === preferred);
    const use = want?.status === 'READY' ? want : sims.find(s => s.status === 'READY') ?? want;
    return Promise.resolve({sims, selected: use?.subId ?? -1, preferred: want?.subId ?? -1});
  });
}

let mounted: ReactTestRenderer.ReactTestRenderer[] = [];
function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>);
  });
  mounted.push(r);
  return r;
}
const byTestId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findAll(n => n.props.testID === id && typeof n.type !== 'string');
const allText = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAllByType(Text).map(t => [].concat(t.props.children).join('')).join('|');
const sendButton = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => /^Send( with|$)/.test(n.props.accessibilityLabel ?? '') && !!n.props.onPress)[0];

async function compose() {
  const r = render(<Compose route={{params: {address: '+919876543210', body: 'hi'}}} navigation={{goBack: jest.fn(), replace: jest.fn()}} />);
  await act(async () => {});
  return r;
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  native.send.mockClear();
  native.sendOnSim.mockClear();
});
afterEach(() => {
  act(() => mounted.forEach(r => r.unmount()));
  mounted = [];
  jest.useRealTimers();
});

describe('SIM names', () => {
  it('uses the SIM name, or the carrier when the name only repeats the slot', () => {
    expect(simTitle(airtel)).toBe('Airtel');
    expect(simLabel(jio)).toBe('SIM 2, Jio');
  });

  it('explains a swap and a blocked send', () => {
    const down: Sim = {...airtel, status: 'NO_SERVICE'};
    const state: SimState = {sims: [down, jio], selected: 7, preferred: 3};
    expect(simNote(state)).toBe('SIM 1: no service. Sending with SIM 2.');
    expect(simNote({...state, selected: 3})).toBe("SIM 1: no service. You can't send right now.");
    expect(simNote({...state, selected: 7, preferred: 7})).toBe('');
  });
});

describe('SIM selector', () => {
  it('is hidden with one SIM and sends as before', async () => {
    phone([airtel]);
    const r = await compose();
    expect(byTestId(r, 'sim-selector')).toHaveLength(0);
    expect(sendButton(r).props.accessibilityLabel).toBe('Send');
    await act(async () => sendButton(r).props.onPress());
    expect(native.send).toHaveBeenCalledWith('+919876543210', 'hi');
    expect(native.sendOnSim).not.toHaveBeenCalled();
  });

  it('shows the preferred SIM, lets the user switch, and sends on it', async () => {
    phone([airtel, jio]);
    const r = await compose();
    const button = byTestId(r, 'sim-selector')[0];
    expect(button.props.accessibilityLabel).toBe('Sending SIM: SIM 1, Airtel, +91 90000 00001');
    expect(button.props.style).toEqual(expect.arrayContaining([expect.objectContaining({minHeight: 48, minWidth: 48})]));
    expect(sendButton(r).props.accessibilityLabel).toBe('Send with SIM 1, Airtel');

    act(() => button.props.onPress());
    await act(async () => byTestId(r, 'sim-option-2')[0].props.onPress());
    expect(native.getSims).toHaveBeenLastCalledWith(-1, '+919876543210', 7);
    expect(sendButton(r).props.accessibilityLabel).toBe('Send with SIM 2, Jio');
    await act(async () => sendButton(r).props.onPress());
    expect(native.sendOnSim).toHaveBeenCalledWith('+919876543210', 'hi', 7);
    expect(native.send).not.toHaveBeenCalled();
  });

  it('disables and explains a SIM with no service', async () => {
    phone([{...airtel, status: 'NO_SERVICE'}, jio]);
    const r = await compose();
    expect(allText(r)).toContain('SIM 1: no service. Sending with SIM 2.');
    act(() => byTestId(r, 'sim-selector')[0].props.onPress());
    const option = byTestId(r, 'sim-option-1')[0];
    expect(option.props.disabled).toBe(true);
    expect(option.props.accessibilityState).toEqual({checked: false, disabled: true});
    expect(option.props.accessibilityLabel).toBe('SIM 1, Airtel, +91 90000 00001, no service');
    expect(allText(r)).toContain('Unavailable: no service');
  });

  it('blocks Send when no SIM can send, and recovers when service returns', async () => {
    phone([{...airtel, status: 'AIRPLANE_MODE'}, {...jio, status: 'AIRPLANE_MODE'}]);
    const r = await compose();
    expect(sendButton(r).props.disabled).toBe(true);
    expect(allText(r)).toContain("SIM 1: airplane mode on. You can't send right now.");
    phone([airtel, jio]);
    await act(async () => { jest.advanceTimersByTime(10_000); });
    expect(sendButton(r).props.disabled).toBe(false);
    expect(byTestId(r, 'sim-note')).toHaveLength(0);
  });
});

describe('SIM badge', () => {
  const failed: Message = {
    id: 5, threadId: 1, address: '+919876543210', body: 'yo', date: 1_700_000_000_000, type: 5, read: true, status: 64,
    isMms: false, state: 'failed', images: [], subId: 7,
  };
  const bubble = (sim?: Sim) => render(<MessageBubble message={failed} sim={sim} onLongPress={() => {}} onRetry={() => {}} />);

  it('names the SIM on the bubble and its retry button', () => {
    const r = bubble(jio);
    expect(byTestId(r, 'sim-badge-5').length).toBeGreaterThan(0);
    expect(allText(r)).toContain('SIM 2');
    expect(r.root.findAll(n => n.props.accessibilityLabel === 'Retry sending with SIM 2, Jio').length).toBeGreaterThan(0);
    expect(r.root.findAll(n => /Not sent\. SIM 2, Jio$/.test(n.props.accessibilityLabel ?? '')).length).toBeGreaterThan(0);
  });

  it('is absent on single-SIM phones', () => {
    const r = bubble(undefined);
    expect(byTestId(r, 'sim-badge-5')).toHaveLength(0);
    expect(r.root.findAll(n => n.props.accessibilityLabel === 'Retry sending').length).toBeGreaterThan(0);
  });
});
