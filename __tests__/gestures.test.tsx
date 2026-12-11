import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {MessageBubble} from '../src/components/MessageBubble';
import {ConversationRow} from '../src/components/ConversationRow';
import {SelectionBar} from '../src/components/SelectionBar';
import {UndoSnackbar} from '../src/components/UndoSnackbar';
import {clampTravel, isHorizontalSwipe, swipeOutcome} from '../src/components/Swipeable';
import {joinBodies, messageDetails, quoteReply, replySnippet, selectedInOrder} from '../src/util/messages';
import {UNDO_MS, useDeferredDelete} from '../src/util/selection';
import {messageKey} from '../src/data/api';
import type {Message, Thread} from '../src/data/types';

const msg = (id: number, body: string, type = 1): Message => ({
  id, threadId: 1, address: '+919876543210', body, date: 1_700_000_000_000 + id, type, read: true, status: 0,
  isMms: false, state: type === 1 ? 'received' : 'sent', images: [],
});

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>);
  });
  return r;
}

const withActions = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.find(n => Array.isArray(n.props.accessibilityActions) && typeof n.props.onAccessibilityAction === 'function');
const names = (node: ReactTestRenderer.ReactTestInstance) => node.props.accessibilityActions.map((a: {name: string}) => a.name);
const fire = (node: ReactTestRenderer.ReactTestInstance, actionName: string) =>
  act(() => node.props.onAccessibilityAction({nativeEvent: {actionName}}));

describe('swipe gesture rules', () => {
  it('only claims clear horizontal drags in an enabled direction', () => {
    expect(isHorizontalSwipe(30, 5, true, false)).toBe(true);
    expect(isHorizontalSwipe(-30, 5, true, false)).toBe(false); // left not enabled
    expect(isHorizontalSwipe(30, 20, true, true)).toBe(false); // too diagonal: a scroll
    expect(isHorizontalSwipe(10, 0, true, true)).toBe(false); // under touch slop: a tap
  });

  it('fires past the threshold or on a fast fling', () => {
    expect(swipeOutcome(80, 0, 72, true, true)).toBe('right');
    expect(swipeOutcome(-80, 0, 72, true, true)).toBe('left');
    expect(swipeOutcome(40, 0, 72, true, true)).toBeNull();
    expect(swipeOutcome(40, 1.5, 72, true, true)).toBe('right');
    expect(swipeOutcome(80, 0, 72, false, true)).toBeNull();
  });

  it('resists past max travel and ignores disabled directions', () => {
    expect(clampTravel(50, 80, true, false)).toBe(50);
    expect(clampTravel(180, 80, true, false)).toBe(95);
    expect(clampTravel(-50, 80, true, false)).toBe(0);
  });
});

describe('message helpers', () => {
  const loaded = [msg(3, 'third'), msg(2, 'second'), msg(1, 'first')]; // newest first, like the list

  it('orders a selection oldest first and joins bodies', () => {
    const picked = selectedInOrder(loaded, new Set(['s1', 's3']), messageKey);
    expect(picked.map(m => m.id)).toEqual([1, 3]);
    expect(joinBodies(picked)).toBe('first\n\nthird');
    expect(joinBodies([msg(4, 'only')])).toBe('only');
  });

  it('quotes a short snippet in replies', () => {
    expect(replySnippet('Are   you\ncoming?')).toBe('Are you coming?');
    expect(replySnippet('x'.repeat(60), 10)).toBe(`${'x'.repeat(9)}…`);
    expect(quoteReply('Are you coming?', 'Yes, 10 min')).toBe('> Are you coming?\nYes, 10 min');
    expect(quoteReply(undefined, 'Hi')).toBe('Hi');
  });

  it('describes a message', () => {
    const d = messageDetails(msg(1, 'hi'), 'Asha', () => 'DATE');
    expect(d).toEqual([
      {label: 'Type', value: 'Text message (SMS)'},
      {label: 'From', value: 'Asha (+919876543210)'},
      {label: 'Received', value: 'DATE'},
      {label: 'Status', value: 'Received'},
    ]);
    expect(messageDetails(msg(2, 'hi', 2), '+919876543210', () => 'D')[1]).toEqual({label: 'To', value: '+919876543210'});
  });
});

describe('delete with undo', () => {
  type Api = ReturnType<typeof useDeferredDelete<number>>;
  let api!: Api;
  function Probe() {
    api = useDeferredDelete<number>();
    return null;
  }
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('hides at once and commits after the undo window', () => {
    const commit = jest.fn();
    render(<Probe />);
    act(() => api.schedule([1, 2], '2 deleted', commit));
    expect([...api.pending]).toEqual([1, 2]);
    expect(api.visible).toBe(true);
    expect(commit).not.toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(UNDO_MS); });
    expect(commit).toHaveBeenCalledWith([1, 2]);
    expect(api.pending.size).toBe(0);
  });

  it('undo forgets the delete', () => {
    const commit = jest.fn();
    render(<Probe />);
    act(() => api.schedule([7], 'deleted', commit));
    act(() => api.undo());
    act(() => { jest.advanceTimersByTime(UNDO_MS * 2); });
    expect(commit).not.toHaveBeenCalled();
    expect(api.visible).toBe(false);
  });

  it('a new delete or leaving the screen commits the pending one', () => {
    const first = jest.fn();
    const second = jest.fn();
    const r = render(<Probe />);
    act(() => api.schedule([1], 'a', first));
    act(() => api.schedule([2], 'b', second));
    expect(first).toHaveBeenCalledWith([1]);
    act(() => r.unmount());
    expect(second).toHaveBeenCalledWith([2]);
  });
});

describe('gesture accessibility actions', () => {
  it('bubble offers Reply, Select, Copy and Delete to TalkBack', () => {
    const onReply = jest.fn();
    const onLongPress = jest.fn();
    const onDelete = jest.fn();
    const onCopy = jest.fn();
    const r = render(<MessageBubble message={msg(1, 'hello')} onLongPress={onLongPress} onRetry={() => {}}
      onReply={onReply} onCopy={onCopy} onDelete={onDelete} />);
    const node = withActions(r);
    expect(names(node)).toEqual(['reply', 'select', 'copy', 'delete']);
    fire(node, 'reply');
    fire(node, 'select');
    fire(node, 'copy');
    fire(node, 'delete');
    expect(onReply).toHaveBeenCalled();
    expect(onLongPress).toHaveBeenCalled();
    expect(onCopy).toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalled();
  });

  it('bubble has no Reply where replying is impossible or while selecting', () => {
    const none = render(<MessageBubble message={msg(1, 'OTP 1234')} onLongPress={() => {}} onRetry={() => {}} />);
    expect(names(withActions(none))).toEqual(['select']);
    const onPress = jest.fn();
    const selecting = render(<MessageBubble message={msg(1, 'hi')} selecting selected onPress={onPress}
      onLongPress={() => {}} onRetry={() => {}} onReply={() => {}} />);
    const node = withActions(selecting);
    expect(node.props.accessibilityActions[0]).toEqual({name: 'select', label: 'Deselect'});
    fire(node, 'select');
    expect(onPress).toHaveBeenCalled();
  });

  const thread: Thread = {
    threadId: 1, address: '+919876543210', name: 'Asha', photoUri: null, snippet: 'Hi',
    date: Date.now(), unread: 2, category: 'PERSONAL', lastType: 1, threadIds: [1], senders: ['+919876543210'],
  };

  it('row offers the swipe actions to TalkBack', () => {
    const onDelete = jest.fn();
    const onToggleRead = jest.fn();
    const r = render(<ConversationRow thread={thread} onPress={() => {}} onLongPress={() => {}} onDelete={onDelete} onToggleRead={onToggleRead} />);
    const node = withActions(r);
    expect(node.props.accessibilityActions).toEqual([
      {name: 'toggleRead', label: 'Mark as read'},
      {name: 'delete', label: 'Delete'},
      {name: 'select', label: 'Select'},
    ]);
    fire(node, 'toggleRead');
    fire(node, 'delete');
    expect(onToggleRead).toHaveBeenCalled();
    expect(onDelete).toHaveBeenCalled();
    const read = render(<ConversationRow thread={{...thread, unread: 0}} onPress={() => {}} onLongPress={() => {}} onToggleRead={() => {}} />);
    expect(withActions(read).props.accessibilityActions[0].label).toBe('Mark as unread');
  });

  it('selection bar puts extra actions in a More options menu', () => {
    jest.useFakeTimers(); // Paper's Menu animates on mount; drop its timers with the test
    const r = render(<SelectionBar count={1} onClose={() => {}} actions={[{icon: 'copy', label: 'Copy text', onPress: () => {}}]}
      overflow={[{icon: 'info', label: 'Message details', onPress: () => {}}]} />);
    expect(r.root.findAll(n => n.props.testID === 'sel-more').length).toBeGreaterThan(0);
    expect(r.root.findAll(n => n.props.testID === 'sel-copy').length).toBeGreaterThan(0);
    act(() => r.unmount());
    jest.clearAllTimers();
    jest.useRealTimers();
  });
});

describe('UndoSnackbar', () => {
  // Paper only skips its auto-hide timer for ±Infinity. A finite huge value (e.g. MAX_SAFE_INTEGER)
  // overflows the native timer, dismisses at once and commits the delete before Undo can be pressed.
  it('never auto-hides: the deferred delete alone decides when it goes away', () => {
    const r = render(<UndoSnackbar visible label="1 message deleted" onUndo={jest.fn()} onDismiss={jest.fn()} />);
    const bar = r.root.find(n => n.props.testID === 'undo-snackbar' && 'duration' in n.props);
    expect(bar.props.duration).toBe(Number.POSITIVE_INFINITY);
    act(() => r.unmount());
  });
});
