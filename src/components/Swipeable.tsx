import React, {useMemo, useRef} from 'react';
import {Animated, PanResponder, StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {SPACE} from '../theme/tokens';
import {Icon, type IconName} from './Icon';
import {haptic} from '../util/haptics';

export type SwipeSide = {icon: IconName; color: string; onColor: string; onSwipe: () => void};
type Props = {
  children: React.ReactNode;
  /** Revealed when dragging to the right (start → end). */
  right?: SwipeSide;
  /** Revealed when dragging to the left (end → start). */
  left?: SwipeSide;
  /** Distance (dp) a drag must pass to trigger. */
  threshold?: number;
  /** Most the content moves (bubbles stay put, rows can slide out). */
  maxTravel?: number;
  /** Slide off-screen before onSwipe (delete), instead of springing back (reply). */
  dismissOnLeft?: boolean;
  /** The same for a swipe to the right. */
  dismissOnRight?: boolean;
  /** Also take horizontal drags that have no action, so letting go is not read as a tap on the content. */
  absorb?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Pure gesture helpers (unit tested). */
export const SWIPE = {slop: 16, ratio: 2};

/** Only clear horizontal drags, in an enabled direction, become swipes; anything else stays a scroll or a tap. */
export function isHorizontalSwipe(dx: number, dy: number, canRight: boolean, canLeft: boolean): boolean {
  if (Math.abs(dx) < SWIPE.slop || Math.abs(dx) < SWIPE.ratio * Math.abs(dy)) return false;
  return dx > 0 ? canRight : canLeft;
}

/** Which side fires when the finger lifts at [dx] (or a fast fling past half the threshold). */
export function swipeOutcome(dx: number, vx: number, threshold: number, canRight: boolean, canLeft: boolean): 'right' | 'left' | null {
  const fling = Math.abs(vx) > 0.8 && Math.abs(dx) > threshold / 2;
  if (canRight && dx > 0 && (dx >= threshold || fling)) return 'right';
  if (canLeft && dx < 0 && (-dx >= threshold || fling)) return 'left';
  return null;
}

/** Drag position with resistance past [max], so the content never leaves its lane. */
export function clampTravel(dx: number, max: number, canRight: boolean, canLeft: boolean): number {
  if ((dx > 0 && !canRight) || (dx < 0 && !canLeft)) return 0;
  const a = Math.abs(dx);
  const d = a <= max ? a : max + (a - max) * 0.15;
  return Math.sign(dx) * d;
}

/**
 * Horizontal swipe built on PanResponder + Animated (native driver), so no extra native libraries.
 * Swipes are not reachable with TalkBack: every user of this must also offer the same action as an
 * accessibility action on its content.
 */
export function Swipeable({children, right, left, threshold = 72, maxTravel = 96, dismissOnLeft = false, dismissOnRight = false, absorb = false, disabled = false, style, testID}: Props) {
  const {reduceMotion} = useScheme();
  const x = useRef(new Animated.Value(0)).current;
  const width = useRef(0);
  const armed = useRef(false);
  const cfg = useRef({right, left, threshold, maxTravel, dismissOnLeft, dismissOnRight, absorb, disabled, reduceMotion});
  cfg.current = {right, left, threshold, maxTravel, dismissOnLeft, dismissOnRight, absorb, disabled, reduceMotion};

  const responder = useMemo(() => {
    const settle = (to: number, done?: () => void) => {
      if (cfg.current.reduceMotion) {
        x.setValue(to);
        done?.();
        return;
      }
      const anim = to === 0
        ? Animated.spring(x, {toValue: 0, useNativeDriver: true, bounciness: 0, speed: 20})
        : Animated.timing(x, {toValue: to, duration: 180, useNativeDriver: true});
      anim.start(() => done?.());
    };
    const can = () => ({r: !cfg.current.disabled && !!cfg.current.right, l: !cfg.current.disabled && !!cfg.current.left});
    const claim = (_: unknown, g: {dx: number; dy: number}) =>
      isHorizontalSwipe(g.dx, g.dy, cfg.current.absorb || can().r, cfg.current.absorb || can().l);
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: claim,
      onMoveShouldSetPanResponder: claim,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { armed.current = false; },
      onPanResponderMove: (_, g) => {
        const {r, l} = can();
        const dismisses = g.dx < 0 ? cfg.current.dismissOnLeft : cfg.current.dismissOnRight;
        const max = dismisses ? width.current || 9999 : cfg.current.maxTravel;
        x.setValue(clampTravel(g.dx, max, r, l));
        const past = Math.abs(g.dx) >= cfg.current.threshold;
        if (past !== armed.current) {
          armed.current = past;
          if (past) haptic('threshold');
        }
      },
      onPanResponderRelease: (_, g) => {
        const {r, l} = can();
        const out = swipeOutcome(g.dx, g.vx, cfg.current.threshold, r, l);
        if (out === 'left' && cfg.current.dismissOnLeft) {
          // Slide out, fire, then reset so a recycled row (or an Undo) comes back in place.
          settle(-(width.current || 400), () => { cfg.current.left?.onSwipe(); x.setValue(0); });
          return;
        }
        if (out === 'right' && cfg.current.dismissOnRight) {
          settle(width.current || 400, () => { cfg.current.right?.onSwipe(); x.setValue(0); });
          return;
        }
        settle(0);
        if (out === 'right') cfg.current.right?.onSwipe();
        else if (out === 'left') cfg.current.left?.onSwipe();
      },
      onPanResponderTerminate: () => settle(0),
    });
  }, [x]);

  const rightOpacity = x.interpolate({inputRange: [0, threshold], outputRange: [0, 1], extrapolate: 'clamp'});
  const leftOpacity = x.interpolate({inputRange: [-threshold, 0], outputRange: [1, 0], extrapolate: 'clamp'});

  return (
    <View style={style} onLayout={e => { width.current = e.nativeEvent.layout.width; }} testID={testID}>
      {right && (
        <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, styles.under, styles.start, {backgroundColor: right.color, opacity: rightOpacity}]}>
          <Icon name={right.icon} size={24} color={right.onColor} />
        </Animated.View>
      )}
      {left && (
        <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, styles.under, styles.end, {backgroundColor: left.color, opacity: leftOpacity}]}>
          <Icon name={left.icon} size={24} color={left.onColor} />
        </Animated.View>
      )}
      <Animated.View style={{transform: [{translateX: x}]}} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  under: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACE.xl},
  start: {justifyContent: 'flex-start'},
  end: {justifyContent: 'flex-end'},
});
