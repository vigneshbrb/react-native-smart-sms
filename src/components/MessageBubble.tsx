import React from 'react';
import {Image, Pressable, StyleSheet, Text, ToastAndroid, View, type AccessibilityActionEvent} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import type {BubbleSwipe, Message} from '../data/types';
import {swipeFirst, swipeLook} from '../util/gestures';
import {api} from '../data/api';
import {highlight, shortTime} from '../util/format';
import {Icon} from './Icon';
import {Swipeable} from './Swipeable';
import {useIconSize} from '../theme/scale';

type Props = {
  message: Message; query?: string; onLongPress: () => void; onRetry: () => void;
  /** Selection mode: taps toggle selection instead of copying or selecting text. */
  selecting?: boolean; selected?: boolean; onPress?: () => void;
  /** In a conversation that merges several sender IDs, name the one this message came from. */
  showSender?: boolean;
  /** The TalkBack "Reply" action (and swipe) quotes this message above the compose box. Omit where replying is impossible. */
  onReply?: () => void;
  /** What swiping right does. */
  swipeRight?: BubbleSwipe;
  /** TalkBack actions for what the selection bar offers. */
  onCopy?: () => void; onDelete?: () => void;
};

/** TalkBack custom actions: swipes and the selection bar are hard to reach, so each is offered here too. */
export function bubbleActions({selecting, selected, reply, copy, del, swipeRight = 'reply'}: {
  selecting: boolean; selected: boolean; reply: boolean; copy: boolean; del: boolean; swipeRight?: BubbleSwipe;
}) {
  const actions = [
    ...(reply && !selecting ? [{name: 'reply', label: 'Reply'}] : []),
    {name: 'select', label: selected ? 'Deselect' : 'Select'},
    ...(copy ? [{name: 'copy', label: 'Copy text'}] : []),
    ...(del ? [{name: 'delete', label: 'Delete'}] : []),
  ];
  return swipeFirst(actions, [swipeRight]);
}

const STATE_LABEL = {received: '', sending: 'Sending…', sent: 'Sent', delivered: 'Delivered', failed: 'Not sent'};

export const MessageBubble = React.memo(function Bubble({message: m, query, onLongPress, onRetry, selecting = false, selected = false, onPress, showSender = false, onReply, onCopy, onDelete, swipeRight = 'reply'}: Props) {
  const {scheme, tones} = useScheme();
  const iconSize = useIconSize();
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

  const swipeRun = {reply: onReply, select: onLongPress, none: undefined}[swipeRight];
  const look = swipeLook(swipeRight, scheme);
  // Reply keeps its quiet, background-less arrow.
  const side = swipeRun && look ? {...look, color: swipeRight === 'reply' ? 'transparent' : look.color, onSwipe: swipeRun} : undefined;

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
    <Swipeable disabled={selecting || !side} threshold={64} maxTravel={80} testID={`bubble-${m.id}`} right={side}>
    <View style={[styles.wrap, mine ? styles.right : styles.left, selected && {backgroundColor: scheme.secondaryContainer}]}>
      <Pressable
        onPress={selecting ? onPress : undefined}
        onLongPress={onLongPress}
        accessibilityState={selecting ? {selected} : undefined}
        accessibilityHint={selecting ? 'Toggles selection.' : `Long press to select.${side ? ` Swipe right to ${swipeRight}.` : ''}`}
        accessibilityActions={bubbleActions({selecting, selected, reply: !!onReply, copy: !!onCopy && !!m.body, del: !!onDelete, swipeRight})}
        onAccessibilityAction={onAction}
        accessibilityLabel={`${mine ? 'You' : showSender ? `From ${m.address}` : 'Received'}: ${m.body}. ${shortTime(m.date)}. ${STATE_LABEL[m.state]}`}
        style={[styles.bubble, {backgroundColor: bg}, mine ? styles.mine : styles.theirs]}>
        {m.images.map(uri => (
          <Image key={uri} source={{uri}} style={styles.image} resizeMode="cover" accessibilityLabel="MMS image" />
        ))}
        {!!m.body && (
          <Text style={[TYPE.bodyLarge, {color: fg}]} selectable={!selecting}>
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
            <Icon name="copy" size={iconSize(18)} color={otpTone.onContainer} />
            <Text style={[TYPE.labelLarge, styles.shrink, {color: otpTone.onContainer}]}>Copy {m.otp.code}</Text>
          </Pressable>
        )}
      </Pressable>
      <View style={[styles.meta, mine && styles.metaRight]}>
        <Text style={[TYPE.labelSmall, styles.shrink, {color: m.state === 'failed' ? scheme.error : scheme.onSurfaceVariant}]}>
          {showSender && !mine ? `${m.address} · ` : ''}{shortTime(m.date)}{STATE_LABEL[m.state] ? ` · ${STATE_LABEL[m.state]}` : ''}
        </Text>
        {m.state === 'delivered' && <Icon name="doneAll" size={iconSize(14)} color={scheme.primary} />}
        {m.state === 'failed' && (
          <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel="Retry sending" style={styles.retry}>
            <Icon name="error" size={iconSize(16)} color={scheme.error} />
            <Text style={[TYPE.labelMedium, {color: scheme.primary}]}>Retry</Text>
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
  otpChip: {flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, minHeight: 48, borderRadius: 24},
  shrink: {flexShrink: 1},
  image: {width: 220, height: 220, borderRadius: 12},
  meta: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 2, paddingHorizontal: 6},
  metaRight: {justifyContent: 'flex-end'},
  retry: {flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 48, paddingHorizontal: 8},
});
