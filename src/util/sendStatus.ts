import {useEffect, useRef} from 'react';
import {AccessibilityInfo} from 'react-native';
import {messageKey} from '../data/api';
import type {Message, MessageState} from '../data/types';
import type {IconName} from '../components/Icon';

/** Indicator per state. SMS has delivery reports but no read receipts, so there is deliberately no "read". */
export const STATUS_ICON: Record<MessageState, IconName | null> = {
  received: null, sending: 'schedule', sent: 'check', delivered: 'doneAll', failed: 'error',
};

const ANNOUNCE: Record<MessageState, string> = {
  received: '', sending: 'Sending', sent: 'Sent', delivered: 'Delivered', failed: 'Not sent',
};

/**
 * Tells real changes apart from re-renders and reloads: which outgoing messages are new since the
 * conversation opened, and which changed state. Kept above the list because its rows are recycled.
 */
export class SendTracker {
  private states: Map<string, MessageState> | null = null;
  private fresh = new Set<string>();

  constructor(private openedAt: number) {}

  /** Feed every loaded list (newest first). Returns what TalkBack should say, or null. */
  update(messages: Message[]): string | null {
    const first = this.states === null;
    const states = (this.states ??= new Map());
    let say: string | null = null;
    for (const m of messages) {
      if (m.type === 1) continue;
      const key = messageKey(m);
      const before = states.get(key);
      states.set(key, m.state);
      if (first || before === m.state) continue;
      // Unseen but older than the screen: an older page being loaded, not a message just sent.
      if (before === undefined) {
        if (m.date < this.openedAt) continue;
        this.fresh.add(key);
        if (m.state === 'sending') continue; // the user just pressed Send; announce what happens next
      }
      say ??= ANNOUNCE[m.state];
    }
    return say;
  }

  /** Should this bubble animate in? True until [entered] is called for it. */
  isFresh = (key: string) => this.fresh.has(key);

  entered = (key: string) => { this.fresh.delete(key); };
}

/** Tracks one conversation and announces each state change once, politely. */
export function useSendTracker(messages: Message[], loading: boolean): SendTracker {
  const tracker = useRef<SendTracker>(null);
  tracker.current ??= new SendTracker(Date.now());
  const say = useRef<string | null>(null);
  // During render, so a new bubble's first frame already knows to animate. Idempotent for the same list.
  if (!loading) say.current = tracker.current.update(messages) ?? say.current;
  useEffect(() => {
    if (!say.current) return;
    AccessibilityInfo.announceForAccessibility(say.current);
    say.current = null;
  }, [messages, loading]);
  return tracker.current;
}
