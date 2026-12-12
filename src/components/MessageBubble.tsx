import React from 'react';
import {Image, Linking, Pressable, StyleSheet, Text, ToastAndroid, View, type AccessibilityActionEvent} from 'react-native';
import {Button} from 'react-native-paper';
import {useScheme} from '../theme/ThemeProvider';
import {TYPE} from '../theme/tokens';
import type {BubbleSwipe, Message, Sim} from '../data/types';
import {simLabel, simSlot} from '../util/sims';
import {swipeFirst, swipeLook} from '../util/gestures';
import {api, messageKey} from '../data/api';
import {highlight, shortTime} from '../util/format';
import {useOtpFresh} from '../util/otp';
import {linkify} from '../util/links';
import {Icon} from './Icon';
import {Swipeable} from './Swipeable';
import {useIconSize} from '../theme/scale';
import {StatusIcon} from './SendMotion';
import {zoomed} from '../util/zoom';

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
  /** The newest outgoing message carries the delivery indicator (sending and failed ones always do). */
  latest?: boolean;
  /** The SIM that sent or received this message; pass only on dual-SIM phones. */
  sim?: Sim;
  /** Conversation text zoom (1 = normal): scales the message text's size and line height only. */
  zoom?: number;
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

export const MessageBubble = React.memo(function Bubble({message: m, query, onLongPress, onRetry, selecting = false, selected = false, onPress, showSender = false, onReply, onCopy, onDelete, swipeRight = 'reply', latest = false, sim, zoom = 1}: Props) {
  const {scheme} = useScheme();
  const iconSize = useIconSize();
  const onAction = (e: AccessibilityActionEvent) => {
    const name = e.nativeEvent.actionName;
    if (name === 'reply') onReply?.();
    else if (name === 'select') (selecting ? onPress : onLongPress)?.();
    else if (name === 'copy') onCopy?.();
    else if (name === 'delete') onDelete?.();
  };
  const otp = useOtpFresh(m.otp ? m.date : undefined) ? m.otp : undefined; // an expired code is plain text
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

  const openLink = (href: string) => {
    if (selecting) return onPress?.();
    Linking.openURL(href).catch(() => ToastAndroid.show('No app can open this link', ToastAndroid.SHORT));
  };

  // Plain text becomes search-highlighted, tappable-link spans. Nested Text stays inside the one selectable body Text.
  const renderText = (text: string, k: string) =>
    linkify(text).flatMap((part, i) => {
      const chunks = highlight(part.text, query ?? '').map((c, j) => (
        <Text key={`${k}${i}-${j}`} style={c.hit ? {backgroundColor: scheme.tertiaryContainer, color: scheme.onTertiaryContainer} : undefined}>
          {c.text}
        </Text>
      ));
      if (!part.href) return chunks;
      const href = part.href;
      return [
        <Text key={`${k}${i}`} onPress={() => openLink(href)} accessibilityRole="link" style={[styles.link, {color: mine ? scheme.onPrimary : scheme.primary}]}>
          {chunks}
        </Text>,
      ];
    });

  const renderBody = () => {
    if (!otp) return renderText(m.body, 'b');
    const {start, end, code} = otp;
    return [
      ...renderText(m.body.slice(0, start), 'a'),
      <Text
        key="otp"
        onPress={() => copyOtp(code)}
        accessibilityRole="button"
        accessibilityLabel={`One-time password ${code.split('').join(' ')}. Tap to copy.`}
        style={styles.otp}>
        {m.body.slice(start, end)}
      </Text>,
      ...renderText(m.body.slice(end), 'c'),
    ];
  };

  // A long press on selectable body text belongs to the native selection handles; if the bubble also reacted to it,
  // it would flip into whole-message selection mode (selectable=false) and kill the text selection. So with a
  // selectable body the bubble itself ignores long press; whole-message select stays on the meta row, the swipe
  // action and the TalkBack "Select" action (and a bubble without text keeps its long press).
  const textSelectable = !!m.body && !selecting;

  const shell = {
    accessibilityState: selecting ? {selected} : undefined,
    accessibilityHint: selecting ? 'Toggles selection.' : `Long press to select.${side ? ` Swipe right to ${swipeRight}.` : ''}`,
    accessibilityActions: bubbleActions({selecting, selected, reply: !!onReply, copy: !!onCopy && !!m.body, del: !!onDelete, swipeRight}),
    onAccessibilityAction: onAction,
    accessibilityLabel: `${mine ? (m.autoReply ? 'You, auto-reply' : 'You') : showSender ? `From ${m.address}` : 'Received'}: ${m.body}. ${shortTime(m.date)}. ${STATE_LABEL[m.state]}${sim ? `. ${simLabel(sim)}` : ''}`,
    style: [styles.bubble, {backgroundColor: bg}, mine ? styles.mine : styles.theirs],
  };
  const content = (
    <>
      {m.images.map(uri => (
        <Image key={uri} source={{uri}} style={styles.image} resizeMode="cover" accessibilityLabel="MMS image" />
      ))}
      {!!m.body && (
        <Text style={[zoomed(TYPE.bodyLarge, zoom), {color: fg}]} selectable={textSelectable}>
          {renderBody()}
        </Text>
      )}
      {otp && (
        <Button
          mode="contained-tonal"
          icon={({color}) => <Icon name="copy" size={iconSize(18)} color={color} />}
          onPress={() => copyOtp(otp.code)}
          accessibilityLabel={`Copy code ${otp.code}`}
          style={styles.otpButton}
          contentStyle={styles.otpButtonContent}>
          Copy {otp.code}
        </Button>
      )}
    </>
  );

  return (
    <Swipeable disabled={selecting || !side} threshold={64} maxTravel={80} testID={`bubble-${m.id}`} right={side}>
    <View style={[styles.wrap, mine ? styles.right : styles.left, selected && {backgroundColor: scheme.secondaryContainer}]}>
      {textSelectable ? (
        // A Pressable here would claim the JS touch responder, and the root view then keeps the long press away
        // from the native TextView, so no selection handles appear. A plain accessible View leaves it alone.
        <View accessible {...shell}>{content}</View>
      ) : (
        <Pressable onPress={selecting ? onPress : undefined} onLongPress={onLongPress} {...shell}>{content}</Pressable>
      )}
      <Pressable onLongPress={onLongPress} onPress={selecting ? onPress : undefined} accessible={false} style={[styles.meta, mine && styles.metaRight]}>
        {sim && (
          <View style={[styles.sim, {borderColor: scheme.outline}]} testID={`sim-badge-${m.id}`}
            importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <View style={[styles.simDot, {backgroundColor: sim.color}]} />
            <Text style={[TYPE.labelSmall, {color: scheme.onSurfaceVariant}]}>{simSlot(sim)}</Text>
          </View>
        )}
        <Text style={[TYPE.labelSmall, styles.shrink, {color: m.state === 'failed' ? scheme.error : scheme.onSurfaceVariant}]}>
          {showSender && !mine ? `${m.address} · ` : ''}{m.autoReply ? 'Auto-reply · ' : ''}{shortTime(m.date)}{STATE_LABEL[m.state] ? ` · ${STATE_LABEL[m.state]}` : ''}
        </Text>
        {mine && (latest || m.state === 'sending' || m.state === 'failed') && <StatusIcon id={messageKey(m)} state={m.state} />}
        {m.state === 'failed' && (
          <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel={sim ? `Retry sending with ${simLabel(sim)}` : 'Retry sending'} style={styles.retry}>
            <Text style={[TYPE.labelMedium, {color: scheme.primary}]}>Retry</Text>
          </Pressable>
        )}
      </Pressable>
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
  link: {textDecorationLine: 'underline'},
  otp: {fontWeight: '700', letterSpacing: 1},
  otpButton: {alignSelf: 'flex-start', borderRadius: 24},
  otpButtonContent: {minHeight: 48},
  shrink: {flexShrink: 1},
  image: {width: 220, height: 220, borderRadius: 12},
  sim: {flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 6, paddingHorizontal: 4},
  simDot: {width: 6, height: 6, borderRadius: 3},
  meta: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 2, paddingHorizontal: 6},
  metaRight: {justifyContent: 'flex-end'},
  retry: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 48, minWidth: 48, paddingHorizontal: 8},
});
