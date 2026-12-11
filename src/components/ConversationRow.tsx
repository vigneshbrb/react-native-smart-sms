import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, SPACE, TYPE} from '../theme/tokens';
import {CATEGORY_LABEL, type Thread} from '../data/types';
import {shortTime} from '../util/format';
import {Avatar} from './Avatar';
import {Icon} from './Icon';
import {CategoryTag} from './CategoryTag';

/** showCategory: draw the category tag (used in the All tab; inside a category it would repeat the chip). */
type Props = {thread: Thread; onPress: () => void; onLongPress: () => void; selected?: boolean; selecting?: boolean; showCategory?: boolean};

export const ConversationRow = React.memo(function Row({thread, onPress, onLongPress, selected = false, selecting = false, showCategory = false}: Props) {
  const {scheme} = useScheme();
  const unread = thread.unread > 0;
  const spam = thread.category === 'SPAM';
  const senderCount = thread.senders?.length ?? 1;
  const group = senderCount > 1 ? `, ${senderCount} senders` : '';
  const a11y = `${thread.name}${group}. ${spam ? 'Spam. ' : ''}${thread.snippet}. ${shortTime(thread.date)}. ${
    unread ? `${thread.unread} unread` : 'Read'
  }${thread.category && !spam ? `. ${CATEGORY_LABEL[thread.category]}` : ''}`;
  const tag = thread.category && (showCategory || spam) ? thread.category : null;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{color: scheme.onSurface + '1F'}}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={selecting ? 'Toggles selection.' : 'Opens the conversation. Long press to select.'}
      accessibilityState={selecting ? {selected} : undefined}
      style={[styles.row, selected && {backgroundColor: scheme.secondaryContainer}]}>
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
