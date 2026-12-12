import {useEffect, useSyncExternalStore} from 'react';
import {PanResponder, type GestureResponderEvent, type PanResponderInstance} from 'react-native';
import {api} from '../data/api';

/** The sizes zoom snaps to (also the values the native setting accepts: ZoomChoices in ChoiceSetting.kt). */
export const ZOOM_STEPS = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
export const DEFAULT_ZOOM = 1;

export const snapZoom = (z: number) =>
  ZOOM_STEPS.reduce((best, s) => (Math.abs(s - z) < Math.abs(best - z) ? s : best), DEFAULT_ZOOM);

/** Next step up or down from [z]; stays put at the ends. */
export const stepZoom = (z: number, dir: 1 | -1) => {
  const i = ZOOM_STEPS.indexOf(snapZoom(z)) + dir;
  return ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, i))];
};

export const zoomLabel = (z: number) => `${Math.round(z * 100)}%`;

/** Scales a text style's size and line height; leaves it untouched at 100%. */
export const zoomed = <T extends {fontSize: number; lineHeight: number}>(style: T, zoom = DEFAULT_ZOOM): T =>
  zoom === DEFAULT_ZOOM ? style : {...style, fontSize: Math.round(style.fontSize * zoom), lineHeight: Math.round(style.lineHeight * zoom)};

// One shared copy so every open conversation follows the same level.
let current = DEFAULT_ZOOM;
let loaded = false;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const publish = (z: number) => { if (z !== current) { current = z; listeners.forEach(l => l()); } };

const load = () => {
  if (loaded) return;
  loaded = true;
  api.threadZoom().then(v => { const z = Number(v); if (ZOOM_STEPS.includes(z)) publish(z); }).catch(() => { loaded = false; });
};

/** Shows [z] now without saving, for the live pinch. */
export const previewZoom = (z: number) => publish(snapZoom(z));

export function saveZoom(z: number) {
  const s = snapZoom(z);
  publish(s);
  api.setThreadZoom(String(s)).catch(() => {});
}

export const useZoom = () => {
  useEffect(load, []);
  return useSyncExternalStore(subscribe, () => current);
};

const gap = (e: GestureResponderEvent) => {
  const [a, b] = e.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
};

/**
 * Two-finger pinch for a scrolling view. It claims the gesture only once a second finger is down, so one-finger
 * scrolling, taps, long presses and swipes reach the list untouched.
 */
export function createPinch(): PanResponderInstance {
  let startGap = 0;
  let startZoom = DEFAULT_ZOOM;
  const two = (e: GestureResponderEvent) => e.nativeEvent.touches.length >= 2;
  const begin = (e: GestureResponderEvent) => { startGap = gap(e); startZoom = current; };
  return PanResponder.create({
    onMoveShouldSetPanResponderCapture: e => { const t = two(e); if (t) begin(e); return t; },
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: e => {
      if (!two(e)) { startGap = 0; return; }
      if (!startGap) return begin(e);
      previewZoom(startZoom * (gap(e) / startGap));
    },
    onPanResponderRelease: () => saveZoom(current),
    onPanResponderTerminate: () => saveZoom(current),
  });
}
