/** Send and delivery-status motion: built-in Animated with the native driver, off under "Remove animations". */
import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Animated, Easing, StyleSheet} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import type {MessageState} from '../data/types';
import {STATUS_ICON} from '../util/sendStatus';
import {Icon} from './Icon';
import {useIconSize} from '../theme/scale';

/** Material 3 "emphasized decelerate": things entering the screen. */
const DECELERATE = Easing.bezier(0.05, 0.7, 0.1, 1);
const STANDARD = Easing.bezier(0.2, 0, 0, 1);
const ENTER_MS = 200;
const SWAP_MS = 240;
const PULSE_MS = 700;
const SIZE = 16;

const timing = (v: Animated.Value, toValue: number, duration: number, easing = STANDARD) =>
  Animated.timing(v, {toValue, duration, easing, useNativeDriver: true});

/** A just-sent bubble rises out of the compose box. [id] restarts the check when the list recycles the row. */
export function SendEntrance({id, enter, onEnter, children}: {id: string; enter: boolean; onEnter: (id: string) => void; children: React.ReactNode}) {
  const {reduceMotion} = useScheme();
  const v = useRef(new Animated.Value(enter && !reduceMotion ? 0 : 1)).current;
  const latest = useRef({enter, onEnter, reduceMotion});
  latest.current = {enter, onEnter, reduceMotion};

  useLayoutEffect(() => {
    const {enter: play, onEnter: done, reduceMotion: still} = latest.current;
    if (!play || still) {
      v.setValue(1);
      if (play) done(id);
      return;
    }
    done(id); // once only: a later remount of this row stays put
    v.setValue(0);
    const anim = timing(v, 1, ENTER_MS, DECELERATE);
    anim.start();
    return () => anim.stop();
  }, [id, v]);

  return (
    <Animated.View style={[styles.origin, {
      opacity: v,
      transform: [
        {translateY: v.interpolate({inputRange: [0, 1], outputRange: [32, 0]})},
        {scale: v.interpolate({inputRange: [0, 1], outputRange: [0.9, 1]})},
      ],
    }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Clock (pulsing) → tick → double tick, or error. Animates only when the same message changes state;
 * mounting, re-rendering and recycling draw the icon as it is. Decorative: the bubble's text says the state.
 */
export function StatusIcon({id, state}: {id: string; state: MessageState}) {
  const {scheme, reduceMotion} = useScheme();
  const size = useIconSize()(SIZE); // grows with the time text next to it
  const progress = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const [shown, setShown] = useState<{id: string; state: MessageState; from: MessageState | null}>({id, state, from: null});

  // Derived during render, so the new icon never flashes fully drawn before it animates in.
  if (shown.id !== id || shown.state !== state) {
    setShown({id, state, from: shown.id === id && !reduceMotion ? shown.state : null});
  }

  useLayoutEffect(() => {
    if (!shown.from) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = timing(progress, 1, SWAP_MS);
    anim.start(({finished}) => finished && setShown(s => ({...s, from: null})));
    return () => anim.stop();
  }, [shown.id, shown.state]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    pulse.setValue(1);
    if (state !== 'sending' || reduceMotion) return;
    const loop = Animated.loop(Animated.sequence([timing(pulse, 0.35, PULSE_MS), timing(pulse, 1, PULSE_MS)]));
    loop.start();
    return () => loop.stop();
  }, [id, state, reduceMotion, pulse]);

  const color = (s: MessageState) => (s === 'failed' ? scheme.error : s === 'delivered' ? scheme.primary : scheme.onSurfaceVariant);
  const name = STATUS_ICON[shown.state];
  const old = shown.from && STATUS_ICON[shown.from];
  if (!name) return null;

  // Ticks "draw in": a clipping window slides right while its content slides back, wiping left to right.
  const draws = !!shown.from && (shown.state === 'sent' || shown.state === 'delivered');
  const slide = (from: number) => progress.interpolate({inputRange: [0, 1], outputRange: [from, 0]});

  return (
    <Animated.View style={[{width: size, height: size}, {opacity: pulse}]} testID={`status-${shown.state}`}
      importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {old && (
        <Animated.View style={[StyleSheet.absoluteFill, {opacity: progress.interpolate({inputRange: [0, 0.6, 1], outputRange: [1, 0, 0]})}]}>
          <Icon name={old} size={size} color={color(shown.from!)} />
        </Animated.View>
      )}
      <Animated.View style={[styles.clip, {width: size, height: size}, draws ? {transform: [{translateX: slide(-size)}]} : {opacity: progress}]}>
        <Animated.View style={draws && {transform: [{translateX: slide(size)}]}}>
          <Icon name={name} size={size} color={color(shown.state)} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** Quick dip-and-return for the Send button. */
export function useLaunch() {
  const {reduceMotion} = useScheme();
  const v = useRef(new Animated.Value(1)).current;
  const play = useCallback(() => {
    if (reduceMotion) return;
    Animated.sequence([timing(v, 0.82, 70), timing(v, 1, 150, DECELERATE)]).start();
  }, [reduceMotion, v]);
  return {play, style: {transform: [{scale: v}]}};
}

/** Wrapper for the Send button, so the button itself stays as it is. */
export function Launch({style, children}: {style: ReturnType<typeof useLaunch>['style']; children: React.ReactNode}) {
  return <Animated.View style={style}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  origin: {transformOrigin: 'right bottom'},
  clip: {overflow: 'hidden'},
});
