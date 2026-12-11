import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ConversationRow, rowActions} from '../src/components/ConversationRow';
import {MessageBubble, bubbleActions} from '../src/components/MessageBubble';
import {Swipeable} from '../src/components/Swipeable';
import {GestureSettingsSection} from '../src/components/GestureSettingsSection';
import {DEFAULT_GESTURES, activeSwipes, loadGestures} from '../src/util/gestures';
import NativeMessages from '../src/native/NativeMessages';
import type {InboxSwipe, Message, Thread} from '../src/data/types';

const native = NativeMessages as jest.Mocked<typeof NativeMessages>;

const thread: Thread = {
  threadId: 1, address: '+919876543210', name: 'Asha', photoUri: null, snippet: 'Hi',
  date: Date.now(), unread: 2, category: 'PERSONAL', lastType: 1, threadIds: [1], senders: ['+919876543210'],
};
const message: Message = {
  id: 1, threadId: 1, address: '+919876543210', body: 'hello', date: 1_700_000_000_000, type: 1, read: true, status: 0,
  isMms: false, state: 'received', images: [],
};

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => { r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>); });
  return r;
}
const swipes = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findByType(Swipeable).props;
const actionNode = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.find(n => Array.isArray(n.props.accessibilityActions) && typeof n.props.onAccessibilityAction === 'function');
const names = (list: {name: string}[]) => list.map(a => a.name);

const handlers = () => ({onPress: jest.fn(), onLongPress: jest.fn(), onDelete: jest.fn(), onToggleRead: jest.fn(), onMove: jest.fn()});

describe('gesture settings', () => {
  it('default to the swipes the app always had, and the master switch turns all off', () => {
    expect(activeSwipes(DEFAULT_GESTURES)).toEqual({left: 'delete', right: 'read', bubble: 'reply'});
    expect(activeSwipes({...DEFAULT_GESTURES, swipeEnabled: false})).toEqual({left: 'none', right: 'none', bubble: 'none'});
  });
});

describe('conversation row swipes follow the settings', () => {
  it.each<[InboxSwipe, keyof ReturnType<typeof handlers>, string]>([
    ['delete', 'onDelete', 'delete'],
    ['read', 'onToggleRead', 'markRead'],
    ['move', 'onMove', 'label'],
    ['select', 'onLongPress', 'check'],
  ])('%s runs its handler and shows its icon, in either direction', (action, handler, icon) => {
    const h = handlers();
    const left = swipes(render(<ConversationRow thread={thread} {...h} swipeLeft={action} swipeRight="none" />));
    expect(left.right).toBeUndefined();
    expect(left.left.icon).toBe(icon);
    expect(left.dismissOnLeft).toBe(action === 'delete');
    left.left.onSwipe();
    expect(h[handler]).toHaveBeenCalledTimes(1);
    const right = swipes(render(<ConversationRow thread={thread} {...h} swipeLeft="none" swipeRight={action} />));
    expect(right.left).toBeUndefined();
    expect(right.right.icon).toBe(icon);
    expect(right.dismissOnRight).toBe(action === 'delete');
  });

  it('gives each action its own background colour', () => {
    const colors = (['delete', 'read', 'move', 'select'] as const).map(
      a => swipes(render(<ConversationRow thread={thread} {...handlers()} swipeLeft={a} />)).left.color);
    expect(new Set(colors).size).toBe(4);
  });

  it('"none" removes the swipe but keeps every TalkBack action', () => {
    const h = handlers();
    const r = render(<ConversationRow thread={thread} {...h} swipeLeft="none" swipeRight="none" />);
    expect(swipes(r).left).toBeUndefined();
    expect(swipes(r).right).toBeUndefined();
    expect(swipes(r).absorb).toBe(true); // a swipe that does nothing must not open the conversation
    const node = actionNode(r);
    expect(names(node.props.accessibilityActions)).toEqual(['toggleRead', 'delete', 'move', 'select']);
    act(() => node.props.onAccessibilityAction({nativeEvent: {actionName: 'move'}}));
    expect(h.onMove).toHaveBeenCalled();
  });

  it('lists the swiped actions first for TalkBack', () => {
    const base = {unread: false, selected: false, del: true, read: true, move: true};
    expect(names(rowActions(base))).toEqual(['toggleRead', 'delete', 'move', 'select']);
    expect(names(rowActions({...base, swipeRight: 'move', swipeLeft: 'select'}))).toEqual(['move', 'select', 'toggleRead', 'delete']);
  });

  it('has no swipe for an action that is unavailable (not the default SMS app)', () => {
    const r = render(<ConversationRow thread={thread} onPress={() => {}} onLongPress={() => {}} />);
    expect(swipes(r).left).toBeUndefined();
    expect(swipes(r).right).toBeUndefined();
  });
});

describe('message swipe follows the settings', () => {
  it('select swipes even where replying is impossible', () => {
    const onLongPress = jest.fn();
    const r = render(<MessageBubble message={message} onLongPress={onLongPress} onRetry={() => {}} swipeRight="select" />);
    expect(swipes(r).right.icon).toBe('check');
    expect(swipes(r).disabled).toBe(false);
    swipes(r).right.onSwipe();
    expect(onLongPress).toHaveBeenCalled();
    expect(actionNode(r).props.accessibilityHint).toContain('Swipe right to select.');
  });

  it('"none" keeps Reply for TalkBack', () => {
    const r = render(<MessageBubble message={message} onLongPress={() => {}} onRetry={() => {}} onReply={() => {}} swipeRight="none" />);
    expect(swipes(r).right).toBeUndefined();
    expect(names(actionNode(r).props.accessibilityActions)).toEqual(['reply', 'select']);
    expect(actionNode(r).props.accessibilityHint).toBe('Long press to select.');
  });

  it('puts the swiped action first', () => {
    const base = {selecting: false, selected: false, reply: true, copy: true, del: true};
    expect(names(bubbleActions(base))).toEqual(['reply', 'select', 'copy', 'delete']);
    expect(names(bubbleActions({...base, swipeRight: 'select'}))).toEqual(['select', 'reply', 'copy', 'delete']);
  });
});

describe('Settings → Gestures', () => {
  beforeEach(() => jest.useFakeTimers()); // Paper animates the switch, radio buttons and dialog
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

  const byId = (r: ReactTestRenderer.ReactTestRenderer, id: string) =>
    r.root.findAll(n => n.props.testID === id && typeof n.props.onPress === 'function')[0];

  it('shows the stored choices and saves changes', async () => {
    native.getSettings.mockImplementation(() => Promise.resolve({swipeEnabled: true, swipeLeft: 'move', swipeRight: 'read', bubbleSwipeRight: 'reply'}));
    const r = render(<GestureSettingsSection />);
    await act(() => loadGestures());
    expect(byId(r, 'gesture-swipeLeft').props.accessibilityLabel).toContain('Move to category');

    act(() => byId(r, 'gesture-swipeLeft').props.onPress());
    expect(byId(r, 'choice-move').props.accessibilityState).toEqual({checked: true});
    act(() => byId(r, 'choice-none').props.onPress());
    expect(native.setChoiceSetting).toHaveBeenCalledWith('swipeLeft', 'none');
    expect(byId(r, 'gesture-swipeLeft').props.accessibilityLabel).toContain('None');

    act(() => byId(r, 'gesture-master').props.onPress());
    expect(native.setSetting).toHaveBeenCalledWith('swipeEnabled', false);
    expect(byId(r, 'gesture-swipeRight').props.accessibilityState).toEqual({disabled: true});
    act(() => r.unmount());
  });
});
