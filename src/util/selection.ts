import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BackHandler} from 'react-native';

/** Pure selection helpers (unit tested). */
export function toggleKey<K>(s: ReadonlySet<K>, k: K): ReadonlySet<K> {
  const n = new Set(s);
  if (n.has(k)) n.delete(k);
  else n.add(k);
  return n;
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "Delete 3 conversations?" */
export function deleteTitle(n: number, one: string) {
  return `Delete ${plural(n, one)}?`;
}

/** True when every one of [all] is selected (and there is at least one). */
export function allSelected<K>(s: ReadonlySet<K>, total: number) {
  return total > 0 && s.size >= total;
}

const EMPTY: ReadonlySet<never> = new Set();

/** Selection state for a list; hardware Back clears it while active. */
export function useSelection<K>() {
  const [selected, setSelected] = useState<ReadonlySet<K>>(EMPTY);
  const active = selected.size > 0;
  const toggle = useCallback((k: K) => setSelected(s => toggleKey(s, k)), []);
  const set = useCallback((ks: Iterable<K>) => setSelected(new Set(ks)), []);
  const clear = useCallback(() => setSelected(EMPTY), []);

  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      clear();
      return true;
    });
    return () => sub.remove();
  }, [active, clear]);

  return useMemo(() => ({selected, active, toggle, set, clear}), [selected, active, toggle, set, clear]);
}

/** How long Undo is offered before a delete reaches the message store. */
export const UNDO_MS = 5000;

/**
 * Delete with Undo: items are hidden at once ([pending]) and [commit] runs after UNDO_MS, when a newer
 * delete replaces it, or when the screen goes away. Undo just forgets them. Provider deletes cannot be
 * reversed, so nothing is deleted until the Undo window has passed.
 */
export function useDeferredDelete<K>() {
  type Job = {keys: ReadonlySet<K>; label: string; commit: (keys: K[]) => void};
  const [job, setJob] = useState<Job | null>(null);
  const jobRef = useRef<Job | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const j = jobRef.current;
    jobRef.current = null;
    setJob(null);
    if (j) j.commit([...j.keys]);
  }, []);

  const schedule = useCallback((keys: Iterable<K>, label: string, commit: (keys: K[]) => void) => {
    flush(); // an older pending delete goes through now
    const j = {keys: new Set(keys), label, commit};
    jobRef.current = j;
    setJob(j);
    timer.current = setTimeout(flush, UNDO_MS);
  }, [flush]);

  const undo = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    jobRef.current = null;
    setJob(null);
  }, []);

  useEffect(() => flush, [flush]); // leaving the screen commits

  return useMemo(() => ({pending: job?.keys ?? (EMPTY as ReadonlySet<K>), label: job?.label ?? '', visible: !!job, schedule, undo, flush}),
    [job, schedule, undo, flush]);
}
