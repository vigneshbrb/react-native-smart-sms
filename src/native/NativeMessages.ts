import type {TurboModule, CodegenTypes} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export type MessagesChangedEvent = {threadId: number};
export type ClassifyProgressEvent = {done: number; total: number};

export interface Spec extends TurboModule {
  /** category: "ALL" or a category name. Resolves Thread[] (see src/data/types.ts). */
  getThreads(offset: number, limit: number, category: string): Promise<Object[]>;
  /** Resolves Message[] newest first, each with OTP span if detected. */
  getMessages(threadId: number, offset: number, limit: number): Promise<Object[]>;
  /** Resolves [{category, unread, total}] */
  categoryCounts(): Promise<Object[]>;
  markThreadRead(threadId: number): Promise<void>;
  deleteMessage(id: number, isMms: boolean): Promise<void>;
  deleteThread(threadId: number): Promise<void>;
  /** Every thread id in a tab ("ALL" or a category), including ones not loaded yet. */
  getThreadIds(category: string): Promise<number[]>;
  /** Every message key ("s<id>" SMS, "m<id>" MMS) in a thread, without bodies. */
  getMessageKeys(threadId: number): Promise<string[]>;
  markThreadsRead(threadIds: ReadonlyArray<number>): Promise<void>;
  /** Marks the newest received message of the conversation unread. */
  markThreadUnread(threadId: number): Promise<void>;
  /** Marks every conversation in the tab read. Resolves the number of conversations. */
  markAllRead(category: string): Promise<number>;
  /** Resolves the number of conversations deleted. */
  deleteThreads(threadIds: ReadonlyArray<number>): Promise<number>;
  /** keys as from getMessageKeys / messageKey(). Resolves the number of keys processed. */
  deleteMessages(keys: ReadonlyArray<string>): Promise<number>;
  /** Resolves the thread id of the sent message. */
  send(address: string, body: string): Promise<number>;
  retry(messageId: number): Promise<void>;
  search(query: string, limit: number): Promise<Object[]>;
  setCategory(threadId: number, address: string, category: string): Promise<void>;
  startBackfill(): void;
  copyOtp(code: string): void;
  smartReplies(threadId: number): Promise<string[]>;
  getSettings(): Promise<Object>;
  setSetting(key: string, value: boolean): Promise<void>;
  /** String settings with fixed values (swipe gestures); rejects unknown keys or values. */
  setChoiceSetting(key: string, value: string): Promise<void>;
  cancelNotifications(threadId: number): void;
  lookupContact(address: string): Promise<Object>;
  /** Ranked recipient suggestions (ContactSuggestion[], see src/data/types.ts). Empty query: recents. */
  searchContacts(query: string, limit: number): Promise<Object[]>;
  /** The conversation (Thread) containing this thread id: a company's sender threads are one. Null if gone. */
  getConversation(threadId: number): Promise<Object | null>;

  /**
   * {sims: Sim[], selected, preferred} (see src/data/types.ts). threadId < 0: look history up by
   * address. picked: subscription chosen on screen, -1 for none.
   */
  getSims(threadId: number, address: string, picked: number): Promise<Object>;
  /** Like send, on the given SIM. */
  sendOnSim(address: string, body: string, subId: number): Promise<number>;
  /** Do Not Disturb mode: {config: DndSettings as JSON, active: is the phone in DND now}. */
  getDnd(): Promise<Object>;
  setDnd(config: string): Promise<void>;
  /** Opens the system's Do Not Disturb settings. */
  openDndSettings(): void;

  readonly onMessagesChanged: CodegenTypes.EventEmitter<MessagesChangedEvent>;
  readonly onClassifyProgress: CodegenTypes.EventEmitter<ClassifyProgressEvent>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeMessages');
