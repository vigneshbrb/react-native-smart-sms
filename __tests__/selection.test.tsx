import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ConversationRow} from '../src/components/ConversationRow';
import {SelectionBar} from '../src/components/SelectionBar';
import {messageKey} from '../src/data/api';
import {allSelected, deleteTitle, plural, toggleKey} from '../src/util/selection';
import type {Thread} from '../src/data/types';

describe('selection helpers', () => {
  it('toggles keys immutably', () => {
    const a = new Set([1, 2]);
    const b = toggleKey(a, 2);
    const c = toggleKey(b, 3);
    expect([...a]).toEqual([1, 2]);
    expect([...b]).toEqual([1]);
    expect([...c]).toEqual([1, 3]);
  });

  it('builds count-aware confirmation titles', () => {
    expect(deleteTitle(1, 'conversation')).toBe('Delete 1 conversation?');
    expect(deleteTitle(3, 'conversation')).toBe('Delete 3 conversations?');
    expect(plural(2, 'message')).toBe('2 messages');
  });

  it('detects select-all', () => {
    expect(allSelected(new Set([1, 2]), 2)).toBe(true);
    expect(allSelected(new Set([1]), 2)).toBe(false);
    expect(allSelected(new Set(), 0)).toBe(false);
  });

  it('message keys match native format', () => {
    expect(messageKey({id: 12, isMms: false})).toBe('s12');
    expect(messageKey({id: 3, isMms: true})).toBe('m3');
  });
});

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>);
  });
  return r;
}

const thread: Thread = {
  threadId: 1, address: '+919876543210', name: 'Asha', photoUri: null, snippet: 'Hi',
  date: Date.now(), unread: 0, category: 'PERSONAL', lastType: 1, threadIds: [1], senders: ['+919876543210'],
};

describe('selection UI', () => {
  it('row exposes selected state in selection mode', () => {
    const r = render(<ConversationRow thread={thread} selecting selected onPress={() => {}} onLongPress={() => {}} />);
    const btn = r.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string');
    expect(btn.props.accessibilityState).toEqual({selected: true});
    expect(btn.props.accessibilityHint).toBe('Toggles selection.');
  });

  it('selection bar shows count and disables actions', () => {
    const onDelete = jest.fn();
    const r = render(
      <SelectionBar count={3} onClose={() => {}} actions={[
        {icon: 'selectAll', label: 'Select all', onPress: () => {}},
        {icon: 'delete', label: 'Delete', onPress: onDelete, disabled: true},
      ]} />,
    );
    expect(r.root.findAll(n => n.props.accessibilityLabel === '3 selected').length).toBeGreaterThan(0);
    const del = r.root.find(n => n.props.testID === 'sel-delete' && n.props.disabled !== undefined);
    expect(del.props.disabled).toBe(true);
  });
});
