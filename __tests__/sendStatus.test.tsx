import React from 'react';
import {AccessibilityInfo, Animated} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {MessageBubble} from '../src/components/MessageBubble';
import {SendEntrance, StatusIcon, useLaunch} from '../src/components/SendMotion';
import {SendTracker, STATUS_ICON} from '../src/util/sendStatus';
import type {Message, MessageState} from '../src/data/types';

const msg = (id: number, state: MessageState, date = 2000, type = 2): Message => ({
  id, threadId: 1, address: '+919876543210', body: `m${id}`, date, type, read: true, status: 0, isMms: false, state, images: [],
});

let reduce = false;
let timingSpy: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  reduce = false;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockImplementation(() => Promise.resolve(reduce));
  timingSpy = jest.spyOn(Animated, 'timing');
});
afterEach(() => {
  act(() => jest.runOnlyPendingTimers());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** Renders inside the theme and waits for the "Remove animations" setting to arrive. */
async function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>); });
  const update = async (next: React.ReactElement) => { await act(async () => r.update(<ThemeProvider>{next}</ThemeProvider>)); };
  return {r, update};
}

const icons = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.type === 'string' && String(n.props.testID).startsWith('status-')).map(n => n.props.testID);

describe('state → icon', () => {
  it('maps every outgoing state and nothing for received; there is no "read"', () => {
    expect(STATUS_ICON).toEqual({received: null, sending: 'schedule', sent: 'check', delivered: 'doneAll', failed: 'error'});
  });

  it('shows the indicator on the latest sent bubble, and on any sending or failed one', async () => {
    const bubble = (state: MessageState, latest: boolean) =>
      <MessageBubble message={msg(1, state)} latest={latest} onLongPress={() => {}} onRetry={() => {}} />;
    const {r, update} = await render(bubble('delivered', true));
    expect(icons(r)).toEqual(['status-delivered']);
    await update(bubble('delivered', false));
    expect(icons(r)).toEqual([]);
    await update(bubble('failed', false));
    expect(icons(r)).toEqual(['status-failed']);
    expect(r.root.findAll(n => n.props.accessibilityLabel === 'Retry sending').length).toBeGreaterThan(0);
  });
});

describe('only transitions animate', () => {
  it('draws a still icon on mount, re-render and row recycling; animates a state change', async () => {
    const {r, update} = await render(<StatusIcon id="s1" state="sent" />);
    await update(<StatusIcon id="s1" state="sent" />);
    await update(<StatusIcon id="s2" state="delivered" />); // the list reused the row for another message
    expect(timingSpy).not.toHaveBeenCalled();
    await update(<StatusIcon id="s2" state="failed" />);
    expect(timingSpy).toHaveBeenCalledTimes(1);
    expect(icons(r)).toEqual(['status-failed']);
  });

  it('pulses only while sending', async () => {
    const loop = jest.spyOn(Animated, 'loop');
    const {update} = await render(<StatusIcon id="s1" state="sending" />);
    expect(loop).toHaveBeenCalledTimes(1);
    await update(<StatusIcon id="s1" state="sent" />);
    expect(loop).toHaveBeenCalledTimes(1);
  });

  it('animates a new bubble in once', async () => {
    const entered = jest.fn();
    const el = (enter: boolean) => <SendEntrance id="s1" enter={enter} onEnter={entered}>{null}</SendEntrance>;
    const {update} = await render(el(true));
    await update(el(false));
    expect(entered).toHaveBeenCalledTimes(1);
    expect(timingSpy).toHaveBeenCalledTimes(1);
  });
});

describe('reduced motion', () => {
  it('changes state instantly: no timing, pulse or button launch', async () => {
    reduce = true;
    const loop = jest.spyOn(Animated, 'loop');
    let launch!: ReturnType<typeof useLaunch>;
    function Probe() { launch = useLaunch(); return null; }
    const entered = jest.fn();
    const el = (state: MessageState, id: string) => (
      <>
        <Probe />
        <SendEntrance id={id} enter onEnter={entered}><StatusIcon id="s1" state={state} /></SendEntrance>
      </>
    );
    const {r, update} = await render(el('sent', 'a'));
    timingSpy.mockClear(); // the setting arrives just after the first mount
    loop.mockClear();
    await update(el('sending', 'b'));
    await update(el('delivered', 'c'));
    act(() => launch.play());
    expect(timingSpy).not.toHaveBeenCalled();
    expect(loop).not.toHaveBeenCalled();
    expect(icons(r)).toEqual(['status-delivered']);
    expect(entered).toHaveBeenCalledWith('c');
  });
});

describe('SendTracker', () => {
  it('stays quiet for what was already there, reloads and older pages', () => {
    const t = new SendTracker(1000);
    expect(t.update([msg(1, 'sent', 500)])).toBeNull();
    expect(t.update([msg(1, 'sent', 500)])).toBeNull();
    expect(t.update([msg(1, 'sent', 500), msg(2, 'delivered', 100)])).toBeNull();
    expect(t.isFresh('s1')).toBe(false);
    expect(t.isFresh('s2')).toBe(false);
  });

  it('marks a just-sent message once and announces each change once', () => {
    const t = new SendTracker(1000);
    t.update([]);
    expect(t.update([msg(3, 'sending')])).toBeNull();
    expect(t.isFresh('s3')).toBe(true);
    t.entered('s3');
    expect(t.update([msg(3, 'sent')])).toBe('Sent');
    expect(t.update([msg(3, 'sent')])).toBeNull();
    expect(t.update([msg(3, 'delivered')])).toBe('Delivered');
    expect(t.update([msg(3, 'delivered')])).toBeNull();
    expect(t.isFresh('s3')).toBe(false);
  });

  it('announces a message first seen already sent, ignores incoming ones', () => {
    const t = new SendTracker(1000);
    t.update([]);
    expect(t.update([msg(4, 'sent'), msg(5, 'received', 2000, 1)])).toBe('Sent');
    expect(t.isFresh('s5')).toBe(false);
  });
});
