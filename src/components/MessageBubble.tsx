import React from 'react';
import {Image, Pressable, StyleSheet, Text, ToastAndroid, View, type AccessibilityActionEvent} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, TYPE} from '../theme/tokens';
import type {Message} from '../data/types';
import {api, messageKey} from '../data/api';
import {highlight, shortTime} from '../util/format';
import {Icon} from './Icon';
import {Swipeable} from './Swipeable';
import {StatusIcon} from './SendMotion';

type Props = {
  message: Message; query?: string; onLongPress: () => void; onRetry: () => void;
  /** Selection mode: taps toggle selection instead of copying or selecting text. */
  selecting?: boolean; selected?: boolean; onPress?: () => void;
  /** In a conversation that merges several sender IDs, name the one this message came from. */
  showSender?: boolean;
  /** Swipe right (or the TalkBack "Reply" action) quotes this message above the compose box. Omit where replying is impossible. */
  onReply?: () => void;
  /** TalkBack actions for what the selection bar offers. */
  onCopy?: () => void; onDelete?: () => void;
  /** The newest outgoing message carries the delivery indicator (sending and failed ones always do). */
  latest?: boolean;
};

/** TalkBack custom actions: swipes and the selection bar are hard to reach, so each is offered here too. */
export function bubbleActions({selecting, selected, reply, copy, del}: {selecting: boolean; selected: boolean; reply: boolean; copy: boolean; del: boolean}) {
  return [
    ...(reply && !selecting ? [{name: 'reply', label: 'Reply'}] : []),
    {name: 'select', label: selected ? 'Deselect' : 'Select'},
    ...(copy ? [{name: 'copy', label: 'Copy text'}] : []),
    ...(del ? [{name: 'delete', label: 'Delete'}] : []),
  ];
}

const STATE_LABEL = {received: '', sending: 'Sending…', sent: 'Sent', delivered: 'Delivered', failed: 'Not sent'};

export const MessageBubble = React.memo(function Bubble({message: m, query, onLongPress, onRetry, selecting = false, selected = false, onPress, showSender = false, onReply, onCopy, onDelete, latest = false}: Props) {
  const {scheme, tones} = useScheme();
  const onAction = (e: AccessibilityActionEvent) => {
    const name = e.nativeEvent.actionName;
    if (name === 'reply') onReply?.();
    else if (name === 'select') (selecting ? onPress : onLongPress)?.();
    else if (name === 'copy') onCopy?.();
    else if (name === 'delete') onDelete?.();
  };
  const otpTone = tones.OTP; // OTP code and its Copy button use the OTP category color everywhere
  const mine = m.type !== 1;
  const bg = mine ? scheme.primary : scheme.surfaceContainerHigh;
  const fg = mine ? scheme.onPrimary : scheme.onSurface;

  const copyOtp = (code: string) => {
    if (selecting) return onPress?.();
    api.copyOtp(code);
    ToastAndroid.show('OTP copied', ToastAndroid.SHORT);
  };

  const renderBody = () => {
    if (!m.otp) {
      return highlight(m.body, query ?? '').map((c, i) => (
        <Text key={i} style={c.hit ? {backgroundColor: scheme.tertiaryContainer, color: scheme.onTertiaryContainer} : undefined}>
          {c.text}
        </Text>
      ));
    }
    const {start, end, code} = m.otp;
    return [
      <Text key="a">{m.body.slice(0, start)}</Text>,
      <Text
        key="otp"
        onPress={() => copyOtp(code)}
        accessibilityRole="button"
        accessibilityLabel={`One-time password ${code.split('').join(' ')}. Tap to copy.`}
        style={[styles.otp, {backgroundColor: otpTone.container, color: otpTone.onContainer}]}>
        {' '}{m.body.slice(start, end)}{' '}
      </Text>,
      <Text key="b">{m.body.slice(end)}</Text>,
    ];
  };

  return (
    <Swipeable disabled={selecting || !onReply} threshold={64} maxTravel={80} testID={`bubble-${m.id}`}
      right={onReply ? {icon: 'reply', color: 'transparent', onColor: scheme.onSurfaceVariant, onSwipe: onReply} : undefined}>
    <View style={[styles.wrap, mine ? styles.right : styles.left, selected && {backgroundColor: scheme.secondaryContainer}]}>
      <Pressable
        onPress={selecting ? onPress : undefined}
        onLongPress={onLongPress}
        accessibilityState={selecting ? {selected} : undefined}
        accessibilityHint={selecting ? 'Toggles selection.' : `Long press to select.${onReply ? ' Swipe right to reply.' : ''}`}
        accessibilityActions={bubbleActions({selecting, selected, reply: !!onReply, copy: !!onCopy && !!m.body, del: !!onDelete})}
        onAccessibilityAction={onAction}
        accessibilityLabel={`${mine ? 'You' : showSender ? `From ${m.address}` : 'Received'}: ${m.body}. ${shortTime(m.date)}. ${STATE_LABEL[m.state]}`}
        style={[styles.bubble, {backgroundColor: bg}, mine ? styles.mine : styles.theirs]}>
        {m.images.map(uri => (
          <Image key={uri} source={{uri}} style={styles.image} resizeMode="cover" accessibilityLabel="MMS image" />
        ))}
        {!!m.body && (
          <Text style={[TYPE.bodyLarge, {color: fg}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER} selectable={!selecting}>
            {renderBody()}
          </Text>
        )}
        {m.otp && (
          <Pressable
            onPress={() => copyOtp(m.otp!.code)}
            android_ripple={{color: otpTone.onContainer + '1F'}}
            accessibilityRole="button"
            accessibilityLabel={`Copy code ${m.otp.code}`}
            style={[styles.otpChip, {backgroundColor: otpTone.container}]}>
            <Icon name="copy" size={18} color={otpTone.onContainer} />
            <Text style={[TYPE.labelLarge, {color: otpTone.onContainer}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>Copy {m.otp.code}</Text>
          </Pressable>
        )}
      </Pressable>
      <View style={[styles.meta, mine && styles.metaRight]}>
        <Text style={[TYPE.labelSmall, {color: m.state === 'failed' ? scheme.error : scheme.onSurfaceVariant}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
          {showSender && !mine ? `${m.address} · ` : ''}{shortTime(m.date)}{STATE_LABEL[m.state] ? ` · ${STATE_LABEL[m.state]}` : ''}
        </Text>
        {mine && (latest || m.state === 'sending' || m.state === 'failed') && <StatusIcon id={messageKey(m)} state={m.state} />}
        {m.state === 'failed' && (
          <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Retry sending" style={styles.retry}>
            <Text style={[TYPE.labelMedium, {color: scheme.primary}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>Retry</Text>
          </Pressable>
        )}
      </View>
    </View>
    </Swipeable>
  );
});

const styles = StyleSheet.create({
  wrap: {paddingHorizontal: 12, marginVertical: 3, maxWidth: '100%'},
  left: {alignItems: 'flex-start'},
  right: {alignItems: 'flex-end'},
  bubble: {maxWidth: '82%', minHeight: 48, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, gap: 8},
  mine: {borderBottomRightRadius: 6},
  theirs: {borderBottomLeftRadius: 6},
  otp: {fontWeight: '700', letterSpacing: 1},
  otpChip: {flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, minHeight: 48, borderRadius: 24},
  image: {width: 220, height: 220, borderRadius: 12},
  meta: {flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2, paddingHorizontal: 6},
  metaRight: {justifyContent: 'flex-end'},
  retry: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 48, minWidth: 48, paddingHorizontal: 8},
});
