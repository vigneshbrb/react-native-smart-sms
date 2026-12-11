import React from 'react';
import {Pressable, StyleSheet, Text, View, type AccessibilityActionEvent} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, SPACE, TYPE} from '../theme/tokens';
import {CATEGORY_LABEL, type InboxSwipe, type Thread} from '../data/types';
import {swipeFirst, swipeLook} from '../util/gestures';
import {shortTime} from '../util/format';
import {Avatar} from './Avatar';
import {Icon} from './Icon';
import {CategoryTag} from './CategoryTag';
import {Swipeable} from './Swipeable';

/** showCategory: draw the category tag (used in the All tab; inside a category it would repeat the chip). */
type Props = {
  thread: Thread; onPress: () => void; onLongPress: () => void; selected?: boolean; selecting?: boolean; showCategory?: boolean;
  /** Each is a TalkBack action, and a swipe when the settings choose it. */
  onDelete?: () => void;
  onToggleRead?: () => void;
  onMove?: () => void;
  /** What swiping left (end → start) and right (start → end) does. */
  swipeLeft?: InboxSwipe;
  swipeRight?: InboxSwipe;
};

/** TalkBack custom actions mirroring the swipes and long press. */
export function rowActions({unread, selected, del, read, move = false, swipeLeft = 'delete', swipeRight = 'read'}: {
  unread: boolean; selected: boolean; del: boolean; read: boolean; move?: boolean; swipeLeft?: InboxSwipe; swipeRight?: InboxSwipe;
}) {
  const actions = [
    ...(read ? [{name: 'toggleRead', label: unread ? 'Mark as read' : 'Mark as unread'}] : []),
    ...(del ? [{name: 'delete', label: 'Delete'}] : []),
    ...(move ? [{name: 'move', label: 'Move to category'}] : []),
    {name: 'select', label: selected ? 'Deselect' : 'Select'},
  ];
  // Turning a swipe off never removes an action here; the settings only decide which come first.
  return swipeFirst(actions, [swipeRight, swipeLeft].map(a => (a === 'read' ? 'toggleRead' : a)));
}

export const ConversationRow = React.memo(function Row({thread, onPress, onLongPress, selected = false, selecting = false, showCategory = false, onDelete, onToggleRead, onMove, swipeLeft = 'delete', swipeRight = 'read'}: Props) {
  const {scheme} = useScheme();
  const unread = thread.unread > 0;
  const onAction = (e: AccessibilityActionEvent) => {
    const name = e.nativeEvent.actionName;
    if (name === 'toggleRead') onToggleRead?.();
    else if (name === 'delete') onDelete?.();
    else if (name === 'move') onMove?.();
    else if (name === 'select') (selecting ? onPress : onLongPress)();
  };
  const spam = thread.category === 'SPAM';
  const senderCount = thread.senders?.length ?? 1;
  const group = senderCount > 1 ? `, ${senderCount} senders` : '';
  const a11y = `${thread.name}${group}. ${spam ? 'Spam. ' : ''}${thread.snippet}. ${shortTime(thread.date)}. ${
    unread ? `${thread.unread} unread` : 'Read'
  }${thread.category && !spam ? `. ${CATEGORY_LABEL[thread.category]}` : ''}`;
  const tag = thread.category && (showCategory || spam) ? thread.category : null;
  const side = (action: InboxSwipe) => {
    const run = {delete: onDelete, read: onToggleRead, move: onMove, select: onLongPress, none: undefined}[action];
    const look = swipeLook(action, scheme, unread);
    return run && look ? {...look, onSwipe: run} : undefined;
  };
  return (
    <Swipeable disabled={selecting} absorb={!selecting} dismissOnLeft={swipeLeft === 'delete'} dismissOnRight={swipeRight === 'delete'} threshold={96} maxTravel={160} style={{backgroundColor: scheme.background}}
      right={side(swipeRight)}
      left={side(swipeLeft)}>
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{color: scheme.onSurface + '1F'}}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={selecting ? 'Toggles selection.' : 'Opens the conversation. Long press to select.'}
      accessibilityState={selecting ? {selected} : undefined}
      accessibilityActions={rowActions({unread, selected, del: !!onDelete, read: !!onToggleRead, move: !!onMove, swipeLeft, swipeRight})}
      onAccessibilityAction={onAction}
      style={[styles.row, {backgroundColor: selected ? scheme.secondaryContainer : scheme.background}]}>
      {selected ? (
        <View style={[styles.check, {backgroundColor: scheme.primary}]}>
          <Icon name="check" size={24} color={scheme.onPrimary} />
        </View>
      ) : (
        <Avatar name={thread.name} address={thread.address} photoUri={thread.photoUri} category={thread.category} />
      )}
      <View style={styles.body}>
        <View style={styles.line}>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            style={[TYPE.titleMedium, styles.flex, {color: scheme.onSurface, fontWeight: unread ? '700' : '500'}]}>
            {thread.name}
          </Text>
          {senderCount > 1 && (
            // Several sender IDs (e.g. JD-HDFCBK-S, AX-HDFCBK) merged into this conversation; announced in the row label.
            <Text maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} importantForAccessibility="no" testID="sender-count"
              style={[TYPE.labelSmall, {color: scheme.onSurfaceVariant}]}>
              {senderCount} senders
            </Text>
          )}
          <Text
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            style={[TYPE.labelMedium, {color: unread ? scheme.primary : scheme.onSurfaceVariant}]}>
            {shortTime(thread.date)}
          </Text>
        </View>
        {tag && <CategoryTag category={tag} testID={`tag-${tag}`} />}
        <View style={styles.line}>
          <Text
            numberOfLines={2}
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            style={[TYPE.bodyMedium, styles.flex, {color: unread ? scheme.onSurface : scheme.onSurfaceVariant, fontWeight: unread ? '600' : '400'}]}>
            {thread.snippet}
          </Text>
          {unread && (
            <View style={[styles.badge, {backgroundColor: scheme.primary}]}>
              <Text style={[TYPE.labelSmall, {color: scheme.onPrimary}]} maxFontSizeMultiplier={1.5}>
                {thread.unread > 99 ? '99+' : thread.unread}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
    </Swipeable>
  );
});

const styles = StyleSheet.create({
  row: {flexDirection: 'row', paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md, gap: SPACE.lg, minHeight: 72, alignItems: 'center'},
  body: {flex: 1, gap: SPACE.xs},
  line: {flexDirection: 'row', alignItems: 'center', gap: 8},
  flex: {flex: 1},
  badge: {minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center'},
  check: {width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center'},
});
