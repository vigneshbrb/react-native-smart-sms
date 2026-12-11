import {useEffect, useSyncExternalStore} from 'react';
import {api} from '../data/api';
import type {BubbleSwipe, GestureSettings, InboxSwipe} from '../data/types';
import type {IconName} from '../components/Icon';
import type {Scheme} from '../theme/tokens';

export const DEFAULT_GESTURES: GestureSettings = {swipeEnabled: true, swipeLeft: 'delete', swipeRight: 'read', bubbleSwipeRight: 'reply'};

export const INBOX_SWIPES: InboxSwipe[] = ['delete', 'read', 'move', 'select', 'none'];
export const BUBBLE_SWIPES: BubbleSwipe[] = ['reply', 'select', 'none'];

export const SWIPE_LABEL: Record<InboxSwipe | BubbleSwipe, string> = {
  delete: 'Delete', read: 'Mark read/unread', move: 'Move to category', select: 'Select', reply: 'Reply', none: 'None',
};

export const INBOX_SWIPE_HINT: Record<InboxSwipe, string> = {
  delete: 'Deletes the conversation, with a moment to undo.',
  read: 'Marks it as read, or as unread if already read.',
  move: 'Asks which category this sender belongs in.',
  select: 'Starts selecting, to act on several at once.',
  none: 'Swiping this way does nothing.',
};
export const BUBBLE_SWIPE_HINT: Record<BubbleSwipe, string> = {
  reply: 'Quotes the message in your reply, where you can reply.',
  select: 'Starts selecting messages.',
  none: 'Swiping a message does nothing.',
};

/** The swipes in force: the master switch turns every one into "none". */
export function activeSwipes(g: GestureSettings): {left: InboxSwipe; right: InboxSwipe; bubble: BubbleSwipe} {
  return g.swipeEnabled
    ? {left: g.swipeLeft, right: g.swipeRight, bubble: g.bubbleSwipeRight}
    : {left: 'none', right: 'none', bubble: 'none'};
}

/** What is revealed behind the content for an action; null for "none". [unread] picks the read/unread icon. */
export function swipeLook(action: InboxSwipe | BubbleSwipe, scheme: Scheme, unread = true): {icon: IconName; color: string; onColor: string} | null {
  switch (action) {
    case 'delete': return {icon: 'delete', color: scheme.error, onColor: scheme.onError};
    case 'read': return {icon: unread ? 'markRead' : 'markUnread', color: scheme.primaryContainer, onColor: scheme.onPrimaryContainer};
    case 'move': return {icon: 'label', color: scheme.tertiaryContainer, onColor: scheme.onTertiaryContainer};
    case 'select': return {icon: 'check', color: scheme.secondaryContainer, onColor: scheme.onSecondaryContainer};
    case 'reply': return {icon: 'reply', color: scheme.surfaceContainerHigh, onColor: scheme.onSurfaceVariant};
    default: return null;
  }
}

/** Puts the actions that have a swipe first (TalkBack menu order follows the settings), keeping the rest as they were. */
export function swipeFirst<T extends {name: string}>(actions: T[], names: string[]): T[] {
  const rank = (a: T) => (names.indexOf(a.name) + 1 || names.length + 1);
  return [...actions].sort((a, b) => rank(a) - rank(b));
}

// One shared copy, so a change in Settings reaches the screens underneath it at once.
// Swipes stay off until the stored choice is known: a swipe must never do what the user turned off.
let current: GestureSettings = {...DEFAULT_GESTURES, swipeEnabled: false};
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const publish = (g: GestureSettings) => { current = g; listeners.forEach(l => l()); };

export const loadGestures = () =>
  api.gestures().then(s => publish({
    swipeEnabled: s.swipeEnabled ?? DEFAULT_GESTURES.swipeEnabled,
    swipeLeft: s.swipeLeft ?? DEFAULT_GESTURES.swipeLeft,
    swipeRight: s.swipeRight ?? DEFAULT_GESTURES.swipeRight,
    bubbleSwipeRight: s.bubbleSwipeRight ?? DEFAULT_GESTURES.bubbleSwipeRight,
  })).catch(() => {});

export function saveGesture<K extends keyof GestureSettings>(key: K, value: GestureSettings[K]) {
  publish({...current, [key]: value});
  api.setGesture(key, value).catch(loadGestures);
}

export function useGestures(): GestureSettings {
  useEffect(() => { loadGestures(); }, []);
  return useSyncExternalStore(subscribe, () => current);
}
