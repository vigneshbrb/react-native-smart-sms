import React from 'react';
import {Pressable, StyleSheet, Text, View, type AccessibilityActionEvent} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {SPACE, TYPE} from '../theme/tokens';
import {CATEGORY_LABEL, type Thread} from '../data/types';
import {shortTime} from '../util/format';
import {Avatar} from './Avatar';
import {Icon} from './Icon';
import {CategoryTag} from './CategoryTag';
import {Swipeable} from './Swipeable';
import {useIconSize, useLargeText} from '../theme/scale';

/** showCategory: draw the category tag (used in the All tab; inside a category it would repeat the chip). */
type Props = {
  thread: Thread; onPress: () => void; onLongPress: () => void; selected?: boolean; selecting?: boolean; showCategory?: boolean;
  /** Swipe left (end → start), or the TalkBack "Delete" action. */
  onDelete?: () => void;
  /** Swipe right (start → end), or the TalkBack "Mark as read/unread" action. */
  onToggleRead?: () => void;
  /** Opens the dialer; only passed for a single personal phone number. */
  onCall?: () => void;
};

/** TalkBack custom actions mirroring the swipes and long press. */
export function rowActions({unread, selected, del, read, call = false}: {unread: boolean; selected: boolean; del: boolean; read: boolean; call?: boolean}) {
  return [
    ...(call ? [{name: 'call', label: 'Call'}] : []),
    ...(read ? [{name: 'toggleRead', label: unread ? 'Mark as read' : 'Mark as unread'}] : []),
    ...(del ? [{name: 'delete', label: 'Delete'}] : []),
    {name: 'select', label: selected ? 'Deselect' : 'Select'},
  ];
}

export const ConversationRow = React.memo(function Row({thread, onPress, onLongPress, selected = false, selecting = false, showCategory = false, onDelete, onToggleRead, onCall}: Props) {
  const {scheme} = useScheme();
  const unread = thread.unread > 0;
  const large = useLargeText();
  const badge = useIconSize()(24); // grows with its number, so it stays a circle
  const onAction = (e: AccessibilityActionEvent) => {
    const name = e.nativeEvent.actionName;
    if (name === 'call') onCall?.();
    else if (name === 'toggleRead') onToggleRead?.();
    else if (name === 'delete') onDelete?.();
    else if (name === 'select') (selecting ? onPress : onLongPress)();
  };
  const spam = thread.category === 'SPAM';
  const senderCount = thread.senders?.length ?? 1;
  const group = senderCount > 1 ? `, ${senderCount} senders` : '';
  const a11y = `${thread.name}${group}. ${spam ? 'Spam. ' : ''}${thread.snippet}. ${shortTime(thread.date)}. ${
    unread ? `${thread.unread} unread` : 'Read'
  }${thread.category && !spam ? `. ${CATEGORY_LABEL[thread.category]}` : ''}`;
  const tag = thread.category && (showCategory || spam) ? thread.category : null;
  // Several sender IDs (e.g. JD-HDFCBK-S, AX-HDFCBK) merged into this conversation; announced in the row label.
  // At large text it moves to its own line so the name keeps its width.
  const senders = senderCount > 1 && (
    <Text importantForAccessibility="no" testID="sender-count" style={[TYPE.labelSmall, {color: scheme.onSurfaceVariant}]}>
      {senderCount} senders
    </Text>
  );
  return (
    <Swipeable disabled={selecting} dismissOnLeft threshold={96} maxTravel={160} style={{backgroundColor: scheme.background}}
      right={onToggleRead ? {icon: unread ? 'markRead' : 'markUnread', color: scheme.primaryContainer, onColor: scheme.onPrimaryContainer, onSwipe: onToggleRead} : undefined}
      left={onDelete ? {icon: 'delete', color: scheme.error, onColor: scheme.onError, onSwipe: onDelete} : undefined}>
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{color: scheme.onSurface + '1F'}}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={selecting ? 'Toggles selection.' : 'Opens the conversation. Long press to select.'}
      accessibilityState={selecting ? {selected} : undefined}
      accessibilityActions={rowActions({unread, selected, del: !!onDelete, read: !!onToggleRead, call: !!onCall})}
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
            style={[TYPE.titleMedium, styles.flex, {color: scheme.onSurface, fontWeight: unread ? '700' : '500'}]}>
            {thread.name}
          </Text>
          {!large && senders}
          <Text
            style={[TYPE.labelMedium, {color: unread ? scheme.primary : scheme.onSurfaceVariant}]}>
            {shortTime(thread.date)}
          </Text>
        </View>
        {large && senders}
        {tag && <CategoryTag category={tag} testID={`tag-${tag}`} />}
        <View style={styles.line}>
          <Text
            numberOfLines={2}
            style={[TYPE.bodyMedium, styles.flex, {color: unread ? scheme.onSurface : scheme.onSurfaceVariant, fontWeight: unread ? '600' : '400'}]}>
            {thread.snippet}
          </Text>
          {unread && (
            <View style={[styles.badge, {minWidth: badge, minHeight: badge, backgroundColor: scheme.primary}]}>
              <Text style={[TYPE.labelSmall, {color: scheme.onPrimary}]}>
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
  badge: {borderRadius: 999, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center'},
  check: {width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center'},
});
