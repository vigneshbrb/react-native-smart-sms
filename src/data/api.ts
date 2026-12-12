import {useCallback, useEffect, useRef, useState} from 'react';
import NativeMessages from '../native/NativeMessages';
import type {AppSettings, CategoryCount, CategoryFilter, ContactSuggestion, DndSettings, GestureSettings, Message, SimState, Thread} from './types';

export const api = {
  threads: (offset: number, limit: number, category: CategoryFilter) =>
    NativeMessages.getThreads(offset, limit, category) as Promise<Thread[]>,
  messages: (threadId: number, offset: number, limit: number) =>
    NativeMessages.getMessages(threadId, offset, limit) as Promise<Message[]>,
  counts: () => NativeMessages.categoryCounts() as Promise<CategoryCount[]>,
  markRead: (threadId: number) => NativeMessages.markThreadRead(threadId),
  deleteMessage: (m: Message) => NativeMessages.deleteMessage(m.id, m.isMms),
  deleteThread: (threadId: number) => NativeMessages.deleteThread(threadId),
  threadIds: (category: CategoryFilter) => NativeMessages.getThreadIds(category),
  messageKeys: (threadId: number) => NativeMessages.getMessageKeys(threadId),
  markThreadsRead: (ids: number[]) => NativeMessages.markThreadsRead(ids),
  markThreadUnread: (threadId: number) => NativeMessages.markThreadUnread(threadId),
  markAllRead: (category: CategoryFilter) => NativeMessages.markAllRead(category),
  deleteThreads: (ids: number[]) => NativeMessages.deleteThreads(ids),
  deleteMessages: (keys: string[]) => NativeMessages.deleteMessages(keys),
  send: (address: string, body: string, subId?: number) =>
    subId == null ? NativeMessages.send(address, body) : NativeMessages.sendOnSim(address, body, subId),
  sims: (threadId: number, address: string, picked: number) => NativeMessages.getSims(threadId, address, picked) as Promise<SimState>,
  retry: (id: number) => NativeMessages.retry(id),
  search: (q: string) => NativeMessages.search(q, 200) as Promise<Message[]>,
  setCategory: (threadId: number, address: string, c: string) => NativeMessages.setCategory(threadId, address, c),
  startBackfill: () => NativeMessages.startBackfill(),
  copyOtp: (code: string) => NativeMessages.copyOtp(code),
  smartReplies: (threadId: number) => NativeMessages.smartReplies(threadId),
  settings: () => NativeMessages.getSettings() as Promise<AppSettings>,
  setSetting: (k: keyof AppSettings, v: boolean) => NativeMessages.setSetting(k, v),
  gestures: () => NativeMessages.getSettings() as Promise<Partial<GestureSettings>>,
  threadZoom: () => (NativeMessages.getSettings() as Promise<{threadZoom?: string}>).then(s => s.threadZoom),
  setThreadZoom: (v: string) => NativeMessages.setChoiceSetting('threadZoom', v),
  setGesture: <K extends keyof GestureSettings>(k: K, v: GestureSettings[K]) =>
    typeof v === 'boolean' ? NativeMessages.setSetting(k, v) : NativeMessages.setChoiceSetting(k, v as string),
  cancelNotifications: (threadId: number) => NativeMessages.cancelNotifications(threadId),
  conversation: (threadId: number) => NativeMessages.getConversation(threadId) as Promise<Thread | null>,
  contact: (address: string) => NativeMessages.lookupContact(address) as Promise<{name: string; photoUri: string | null}>,
  searchContacts: (q: string, limit = 20) => NativeMessages.searchContacts(q, limit) as Promise<ContactSuggestion[]>,
  dnd: async () => {
    const r = (await NativeMessages.getDnd()) as {config: string; active: boolean};
    return {settings: JSON.parse(r.config) as DndSettings, active: r.active};
  },
  setDnd: (s: DndSettings) => NativeMessages.setDnd(JSON.stringify(s)),
  openDndSettings: () => NativeMessages.openDndSettings(),
};

/** Re-runs [load] whenever native reports a message change (optionally only for one thread). */
export function useLive<T>(load: () => Promise<T>, initial: T, threadId?: number) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;
  const refresh = useCallback(() => {
    loadRef.current()
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    refresh();
    const sub = NativeMessages.onMessagesChanged(e => {
      if (threadId == null || e.threadId < 0 || e.threadId === threadId) refresh();
    });
    return () => sub.remove();
  }, [refresh, threadId]);
  return {data, loading, refresh};
}

export function useClassifyProgress() {
  const [p, setP] = useState<{done: number; total: number} | null>(null);
  useEffect(() => {
    const sub = NativeMessages.onClassifyProgress(e => setP(e.done >= e.total ? null : e));
    return () => sub.remove();
  }, []);
  return p;
}

/** Stable key for a message, shared with native ("s<id>" SMS, "m<id>" MMS). */
export const messageKey = (m: Pick<Message, 'id' | 'isMms'>) => `${m.isMms ? 'm' : 's'}${m.id}`;
