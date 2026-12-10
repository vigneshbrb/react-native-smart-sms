import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, TYPE} from '../theme/tokens';
import type {Thread} from '../data/types';
import {shortTime} from '../util/format';
import {Avatar} from './Avatar';

type Props = {thread: Thread; onPress: () => void; onLongPress: () => void};

export const ConversationRow = React.memo(function ConversationRow({thread, onPress, onLongPress}: Props) {
  const {scheme} = useScheme();
  const unread = thread.unread > 0;
  const spam = thread.category === 'SPAM';
  const a11y = `${thread.name}. ${spam ? 'Spam. ' : ''}${thread.snippet}. ${shortTime(thread.date)}. ${
    unread ? `${thread.unread} unread` : 'Read'
  }`;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{color: scheme.onSurface + '1F'}}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="Opens the conversation. Long press for more options."
      style={styles.row}>
      <Avatar name={thread.name} address={thread.address} photoUri={thread.photoUri} />
      <View style={styles.body}>
        <View style={styles.line}>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            style={[TYPE.titleMedium, styles.flex, {color: scheme.onSurface, fontWeight: unread ? '700' : '500'}]}>
            {thread.name}
          </Text>
          <Text
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            style={[TYPE.labelMedium, {color: unread ? scheme.primary : scheme.onSurfaceVariant}]}>
            {shortTime(thread.date)}
          </Text>
        </View>
        <View style={styles.line}>
          {spam && (
            <Text style={[TYPE.labelSmall, styles.spam, {color: scheme.onTertiaryContainer, backgroundColor: scheme.tertiaryContainer}]}>
              Spam
            </Text>
          )}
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
  row: {flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 16, minHeight: 72, alignItems: 'center'},
  body: {flex: 1, gap: 2},
  line: {flexDirection: 'row', alignItems: 'center', gap: 8},
  flex: {flex: 1},
  badge: {minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center'},
  spam: {paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden'},
});
