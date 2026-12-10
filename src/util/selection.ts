import {useCallback, useEffect, useMemo, useState} from 'react';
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
