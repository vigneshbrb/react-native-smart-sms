import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {api} from '../data/api';
import type {Sim, SimState, SimStatus} from '../data/types';

/** How often a dual-SIM screen re-reads service state while open. */
export const SIM_REFRESH_MS = 10_000;

export const simSlot = (s: Pick<Sim, 'slot'>) => `SIM ${s.slot + 1}`;

/** The SIM's own name ("Jio", "Work"), or its carrier when the name only repeats the slot. */
export function simTitle(s: Pick<Sim, 'slot' | 'name' | 'carrier'>): string {
  const name = s.name.trim();
  return name && name.replace(/\s+/g, '').toUpperCase() !== `SIM${s.slot + 1}` ? name : s.carrier.trim();
}

/** "SIM 2, Jio" */
export const simLabel = (s: Pick<Sim, 'slot' | 'name' | 'carrier'>) => [simSlot(s), simTitle(s)].filter(Boolean).join(', ');

export const SIM_PROBLEM: Record<SimStatus, string> = {
  READY: '', NO_SERVICE: 'no service', AIRPLANE_MODE: 'airplane mode on', NO_SMS: 'cannot send SMS',
};

/** What to tell the user about the choice, or '' when the preferred SIM is ready. */
export function simNote({sims, selected, preferred}: SimState): string {
  const now = sims.find(s => s.subId === selected);
  const wanted = sims.find(s => s.subId === preferred);
  if (!now || !wanted) return '';
  if (now.status !== 'READY') return `${simSlot(now)}: ${SIM_PROBLEM[now.status]}. You can't send right now.`;
  return wanted === now ? '' : `${simSlot(wanted)}: ${SIM_PROBLEM[wanted.status]}. Sending with ${simSlot(now)}.`;
}

const NONE: SimState = {sims: [], selected: -1, preferred: -1};

/**
 * SIM choice for one compose box. Native decides (screen pick, else last used in the conversation,
 * else system default, skipping SIMs that cannot send). With fewer than two SIMs everything here is
 * inert: subId is undefined and sending works as before.
 * threadId < 0: history is looked up by address. changes: re-read when this value changes.
 */
export function useSims(threadId: number, address: string, changes?: unknown) {
  const [state, setState] = useState<SimState>(NONE);
  const [picked, setPicked] = useState(-1);
  const seq = useRef(0);
  const last = useRef(JSON.stringify(NONE));
  const apply = useCallback((next: SimState) => {
    const json = JSON.stringify(next);
    if (json === last.current) return; // keep identities stable so message bubbles do not re-render
    last.current = json;
    setState(next);
  }, []);
  const refresh = useCallback(() => {
    const id = ++seq.current;
    api.sims(threadId, address, picked).then(s => id === seq.current && s && apply(s), () => {});
  }, [threadId, address, picked, apply]);

  useEffect(refresh, [refresh, changes]);
  const dual = state.sims.length > 1;
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => s === 'active' && refresh());
    const timer = dual ? setInterval(refresh, SIM_REFRESH_MS) : undefined;
    return () => {
      sub?.remove();
      if (timer) clearInterval(timer);
    };
  }, [dual, refresh]);

  const pick = useCallback((subId: number) => {
    apply({sims: JSON.parse(last.current).sims, selected: subId, preferred: subId});
    setPicked(subId);
  }, [apply]);

  const selected = dual ? state.sims.find(s => s.subId === state.selected) : undefined;
  return {
    sims: state.sims,
    dual,
    selected,
    /** Pass to api.send. */
    subId: selected?.subId,
    blocked: !!selected && selected.status !== 'READY',
    note: dual ? simNote(state) : '',
    sendLabel: selected ? `Send with ${simLabel(selected)}` : 'Send',
    pick,
    refresh,
  };
}
