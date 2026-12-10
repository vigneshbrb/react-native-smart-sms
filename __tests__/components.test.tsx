import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {ThemeProvider} from '../src/theme/ThemeProvider';
import {ConversationRow} from '../src/components/ConversationRow';
import {CategoryChips} from '../src/components/CategoryChips';
import type {Thread} from '../src/data/types';

const thread: Thread = {
  threadId: 1, address: '+919876543210', name: 'Asha', photoUri: null, snippet: 'Are you coming?',
  date: Date.now(), unread: 2, category: 'PERSONAL', lastType: 1,
};

function render(el: React.ReactElement) {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ThemeProvider>{el}</ThemeProvider>);
  });
  return r;
}

describe('accessibility', () => {
  it('conversation row announces sender, preview, time and unread state', () => {
    const r = render(<ConversationRow thread={thread} onPress={() => {}} onLongPress={() => {}} />);
    const btn = r.root.find(n => n.props.accessibilityRole === 'button' && typeof n.props.accessibilityLabel === 'string');
    expect(btn.props.accessibilityLabel).toMatch(/Asha\. Are you coming\?\. .+\. 2 unread/);
  });

  it('category chips start with All and expose tab state', () => {
    const r = render(<CategoryChips value="ALL" onChange={() => {}} counts={[{category: 'OTP', total: 3, unread: 1}]} />);
    const tabs = r.root.findAll(n => n.props.accessibilityRole === 'tab' && n.props.testID);
    expect(tabs[0].props.testID).toBe('chip-ALL');
    expect(tabs[0].props.accessibilityState).toEqual({selected: true});
    expect(tabs.find(t => t.props.testID === 'chip-OTP')!.props.accessibilityLabel).toBe('OTP, 1 unread');
  });
});
