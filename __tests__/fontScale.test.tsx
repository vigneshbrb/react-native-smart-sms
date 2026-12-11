import React from 'react';
import {StyleSheet, Text, useWindowDimensions} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {MD3LightTheme} from 'react-native-paper';
import {ThemeProvider, systemFonts} from '../src/theme/ThemeProvider';
import {scaledIcon} from '../src/theme/scale';
import {ConversationRow} from '../src/components/ConversationRow';
import {MessageBubble} from '../src/components/MessageBubble';
import {CategoryChips} from '../src/components/CategoryChips';
import {CategoryTag} from '../src/components/CategoryTag';
import {LimitedBanner} from '../src/components/Banner';
import {SelectionBar} from '../src/components/SelectionBar';
import {Avatar} from '../src/components/Avatar';
import type {Message, Thread} from '../src/data/types';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({__esModule: true, default: jest.fn()}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const setScale = (fontScale: number) =>
  (useWindowDimensions as jest.Mock).mockReturnValue({width: 411, height: 914, scale: 2.625, fontScale});

const thread: Thread = {
  threadId: 4, address: 'JD-HDFCBK-S', name: 'HDFC Bank', photoUri: null, snippet: 'Rs 500 debited from your account',
  date: Date.UTC(2026, 0, 2), unread: 120, category: 'TRANSACTIONS', lastType: 1, threadIds: [4, 7], senders: ['JD-HDFCBK-S', 'AX-HDFCBK'],
};
const otpMessage: Message = {
  id: 1, threadId: 4, address: 'JD-HDFCBK-S', name: null, body: 'Your OTP is 482913', date: Date.now(), type: 1, // fresh, so the Copy button shows
  read: true, state: 'received', otp: {code: '482913', start: 12, end: 18}, images: [], isMms: false,
} as unknown as Message;

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>);
  });
  return r;
}

const texts = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType(Text);
const flat = (style: unknown) => StyleSheet.flatten(style as never) as Record<string, unknown>;
const iconSizes = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type !== 'string' && n.props.viewBox === '0 0 24 24' && typeof n.props.width === 'number')
    .map(n => n.props.width as number);

const KEY_COMPONENTS: [string, () => React.ReactElement][] = [
  ['conversation row', () => <ConversationRow thread={thread} showCategory onPress={() => {}} onLongPress={() => {}} />],
  ['message bubble with OTP', () => <MessageBubble message={otpMessage} onLongPress={() => {}} onRetry={() => {}} />],
  ['category chips', () => <CategoryChips value="OTP" onChange={() => {}} counts={[]} />],
  ['category tag', () => <CategoryTag category="TRANSACTIONS" />],
  ['limited banner', () => <LimitedBanner icon="bell" text="Notifications are off." action="Turn on" onAction={() => {}} />],
];

describe.each([1, 1.3, 2])('system font scale %s', fontScale => {
  beforeEach(() => setScale(fontScale));

  it.each(KEY_COMPONENTS)('%s never caps, freezes or boxes in its text', (_name, el) => {
    for (const t of texts(render(el()))) {
      expect(t.props.maxFontSizeMultiplier).toBeUndefined();
      // The avatar initial is the one fixed-size text (see Avatar.tsx).
      if (t.props.allowFontScaling === false) expect(flat(t.props.style).fontSize).toBeCloseTo(48 * 0.42);
      expect(flat(t.props.style)?.height).toBeUndefined();
    }
  });

  it('icons next to text scale with it', () => {
    expect(iconSizes(render(<CategoryTag category="OTP" />))).toContain(scaledIcon(14, fontScale));
    expect(iconSizes(render(<CategoryChips value="ALL" onChange={() => {}} counts={[]} />))).toContain(scaledIcon(18, fontScale));
    expect(iconSizes(render(<MessageBubble message={otpMessage} onLongPress={() => {}} onRetry={() => {}} />))).toContain(scaledIcon(18, fontScale));
  });

  it('layouts match the snapshot', () => {
    const layout = KEY_COMPONENTS.map(([name, el]) => ({
      name,
      text: texts(render(el())).map(t => {
        const s = flat(t.props.style) ?? {};
        return [s.fontSize, s.lineHeight, s.flex ?? s.flexShrink, t.props.numberOfLines].map(v => v ?? '-').join(' ');
      }),
      icons: iconSizes(render(el())),
    }));
    expect(layout).toMatchSnapshot();
  });

  it('selection bar keeps "selected" for TalkBack when only the number fits', () => {
    const r = render(<SelectionBar count={3} onClose={() => {}} actions={[]} />);
    const title = texts(r).map(t => t.props.children).find(c => c === '3' || c === '3 selected');
    expect(title).toBe(fontScale >= 1.3 ? '3' : '3 selected');
    expect(r.root.findAll(n => n.props.accessibilityLabel === '3 selected').length).toBeGreaterThan(0);
  });

  it('avatar initial stays inside its circle', () => {
    const r = render(<Avatar name="Asha" address="+919876543210" photoUri={null} />);
    expect(texts(r)[0].props.allowFontScaling).toBe(false);
  });
});

it('Paper text uses the system font, not a named family', () => {
  for (const v of Object.values(systemFonts(MD3LightTheme.fonts))) expect(v).not.toHaveProperty('fontFamily');
});

/** Guards new code too: caps and named font families break the system Font size and font settings. */
it('no source file caps font scaling or names a font family', () => {
  const fs = require('fs');
  const path = require('path');
  const walk = (dir: string): string[] => fs.readdirSync(dir, {withFileTypes: true})
    .flatMap((e: {name: string; isDirectory: () => boolean}) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const file of walk('src')) {
    const code = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').replace(/MaxFontSizeMultiplier=\{NO_FONT_CAP\}/g, '');
    expect([file, code.match(/axFontSizeMultiplier=|fontFamily:/)?.[0]]).toEqual([file, undefined]);
  }
});
