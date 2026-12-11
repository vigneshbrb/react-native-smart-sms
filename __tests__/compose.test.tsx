import React from 'react';
import {PermissionsAndroid, Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {Compose, SEARCH_DEBOUNCE_MS} from '../src/screens/Compose';
import {ContactSuggestionRow, suggestionLabel} from '../src/components/ContactSuggestionRow';
import NativeMessages from '../src/native/NativeMessages';
import type {ContactSuggestion} from '../src/data/types';
import {looksLikeNumber, splitRanges} from '../src/util/format';

jest.mock('react-native-safe-area-context', () => {
  const insets = {top: 0, bottom: 0, left: 0, right: 0};
  return {
    useSafeAreaInsets: () => insets,
    SafeAreaProvider: ({children}: {children: React.ReactNode}) => children,
    SafeAreaInsetsContext: {Consumer: ({children}: {children: (i: typeof insets) => React.ReactNode}) => children(insets)},
  };
});

const native = NativeMessages as jest.Mocked<typeof NativeMessages>;

const vignesh: ContactSuggestion = {
  name: 'Vignesh Palanivel', number: '+91 98765 43210', label: 'Mobile', photoUri: null, recent: true, contactId: 1,
  nameRanges: [[0, 1], [8, 9]], numberRanges: [],
};
const work: ContactSuggestion = {...vignesh, number: '080-2345 6789', label: 'Work', recent: false};

describe('contact suggestion helpers', () => {
  it('splits text on native match ranges', () => {
    expect(splitRanges('Vignesh Palanivel', [[8, 9], [0, 1]])).toEqual([
      {text: 'V', hit: true}, {text: 'ignesh ', hit: false}, {text: 'P', hit: true}, {text: 'alanivel', hit: false},
    ]);
    expect(splitRanges('abc', [])).toEqual([{text: 'abc', hit: false}]);
    expect(splitRanges('abc', [[1, 99]])).toEqual([{text: 'a', hit: false}, {text: 'bc', hit: true}]);
  });

  it('recognises numbers typed in the To field', () => {
    expect(looksLikeNumber('+91 98765')).toBe(true);
    expect(looksLikeNumber('(080) 2345')).toBe(true);
    expect(looksLikeNumber('vp')).toBe(false);
    expect(looksLikeNumber('12')).toBe(false);
  });

  it('labels a suggestion for TalkBack with name, label, number and recency', () => {
    expect(suggestionLabel(vignesh)).toBe('Vignesh Palanivel, Mobile, +91 98765 43210, recent');
    expect(suggestionLabel({...vignesh, name: '', label: '', recent: false})).toBe('+91 98765 43210');
  });
});

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>);
  });
  return r;
}

const nav = () => ({goBack: jest.fn(), replace: jest.fn()});
const byTestId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
  r.root.findAll(n => n.props.testID === id && typeof n.type !== 'string');
const allText = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAllByType(Text).map(t => [].concat(t.props.children).join('')).join('|');

async function flush() {
  await act(async () => {
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS + 10);
  });
  await act(async () => {});
}

describe('Compose recipient picker', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
    native.searchContacts.mockReset();
    native.searchContacts.mockImplementation((q: string) => Promise.resolve(q === 'vp' ? [vignesh, work] : []) as never);
  });
  afterEach(() => jest.useRealTimers());

  it('shows recents for an empty query, then debounced suggestions as you type', async () => {
    native.searchContacts.mockResolvedValueOnce([vignesh] as never);
    const r = render(<Compose route={{}} navigation={nav()} />);
    await flush();
    expect(native.searchContacts).toHaveBeenLastCalledWith('', 20);
    expect(allText(r)).toContain('Recent');

    const to = byTestId(r, 'to-input')[0];
    act(() => to.props.onChangeText('v'));
    act(() => to.props.onChangeText('vp'));
    await flush();
    // Debounced: the intermediate "v" never reached native.
    expect(native.searchContacts.mock.calls.map(c => c[0])).toEqual(['', 'vp']);
    expect(byTestId(r, 'suggestion-+91 98765 43210').length).toBeGreaterThan(0);
    expect(byTestId(r, 'suggestion-080-2345 6789').length).toBeGreaterThan(0);
  });

  it('picking a suggestion shows a chip and sends to that number', async () => {
    const r = render(<Compose route={{}} navigation={nav()} />);
    await flush();
    act(() => byTestId(r, 'to-input')[0].props.onChangeText('vp'));
    await flush();
    act(() => byTestId(r, 'suggestion-080-2345 6789')[0].props.onPress());
    const chip = byTestId(r, 'recipient-chip')[0];
    expect(chip.props.accessibilityLabel).toBe('To Vignesh Palanivel, 080-2345 6789');
    expect(byTestId(r, 'to-input')).toHaveLength(0);

    const body = r.root.find(n => n.props.accessibilityLabel === 'Message' && n.props.onChangeText);
    act(() => body.props.onChangeText('hi'));
    await act(async () => {
      r.root.find(n => n.props.accessibilityLabel === 'Send' && n.props.onPress).props.onPress();
    });
    expect(native.send).toHaveBeenCalledWith('080-2345 6789', 'hi');

    act(() => byTestId(r, 'recipient-remove')[0].props.onPress());
    expect(byTestId(r, 'to-input').length).toBeGreaterThan(0);
  });

  it('still allows a raw number', async () => {
    const r = render(<Compose route={{}} navigation={nav()} />);
    await flush();
    act(() => byTestId(r, 'to-input')[0].props.onChangeText('98400 12345'));
    await flush();
    const raw = byTestId(r, 'suggestion-raw')[0];
    expect(raw.props.accessibilityLabel).toBe('Send to 98400 12345');
    act(() => raw.props.onPress());
    expect(byTestId(r, 'recipient-chip')[0].props.accessibilityLabel).toBe('To 98400 12345');
  });

  it('prompts for contacts access when it is not granted', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
    const r = render(<Compose route={{}} navigation={nav()} />);
    await flush();
    expect(byTestId(r, 'contacts-permission').length).toBeGreaterThan(0);
    expect(allText(r)).toContain('Allow contacts to find people by name.');
  });

  it('suggestion rows are 48dp+ buttons with the match highlighted', () => {
    const r = render(<ContactSuggestionRow item={vignesh} onPress={() => {}} />);
    const btn = r.root.find(n => n.props.accessibilityRole === 'button' && n.props.testID);
    expect(btn.props.style.minHeight).toBeGreaterThanOrEqual(48);
    const bold = r.root.findAllByType(Text).filter(t => t.props.style?.fontWeight === '700').map(t => t.props.children);
    expect(bold).toEqual(['V', 'P']);
  });
});
