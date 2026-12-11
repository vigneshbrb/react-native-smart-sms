import React from 'react';
import {Linking} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ConversationRow, rowActions} from '../src/components/ConversationRow';
import {callNumber, canCall, dialUri} from '../src/util/call';
import type {Thread} from '../src/data/types';

describe('canCall', () => {
  it('allows a single personal phone number', () => {
    expect(canCall('+91 98765 43210')).toBe(true);
    expect(canCall('9876543210', ['9876543210'])).toBe(true);
  });
  it('refuses business senders, short codes and merged company conversations', () => {
    expect(canCall('JD-HDFCBK-S')).toBe(false);
    expect(canCall('57575796')).toBe(false);
    expect(canCall('HDFCBK', ['JD-HDFCBK-S', 'VD-HDFCBK-S'])).toBe(false);
  });
});

describe('dialUri', () => {
  it('strips formatting and keeps a leading +', () => {
    expect(dialUri(' +91 98765-43210 ')).toBe('tel:+919876543210');
    expect(dialUri('(080) 2345.6789')).toBe('tel:08023456789');
  });
});

describe('callNumber', () => {
  it('opens the dialer with the cleaned number', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await callNumber('+91 98765 43210');
    expect(open).toHaveBeenCalledWith('tel:+919876543210');
    open.mockRestore();
  });
});

describe('conversation row Call action', () => {
  const thread: Thread = {
    threadId: 1, address: '+919876543210', name: 'Vijay Kumar', photoUri: null, snippet: 'Hi',
    date: Date.now(), unread: 0, category: 'PERSONAL', lastType: 1, threadIds: [1], senders: ['+919876543210'],
  };

  it('lists Call first only when a call handler is given', () => {
    expect(rowActions({unread: false, selected: false, del: true, read: true, call: true})[0]).toEqual({name: 'call', label: 'Call'});
    expect(rowActions({unread: false, selected: false, del: true, read: true}).map(a => a.name)).not.toContain('call');
  });

  it('runs onCall from the TalkBack action', () => {
    const onCall = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <ThemeProvider><ConversationRow thread={thread} onPress={jest.fn()} onLongPress={jest.fn()} onCall={onCall} /></ThemeProvider>,
      );
    });
    const node = r.root.find(n => Array.isArray(n.props.accessibilityActions) && typeof n.props.onAccessibilityAction === 'function');
    act(() => node.props.onAccessibilityAction({nativeEvent: {actionName: 'call'}}));
    expect(onCall).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });
});
