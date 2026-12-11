export type Category = 'PERSONAL' | 'OTP' | 'TRANSACTIONS' | 'UPDATES' | 'PROMOTIONS' | 'SPAM';
export type CategoryFilter = 'ALL' | Category;

export const CATEGORY_FILTERS: CategoryFilter[] = ['ALL', 'PERSONAL', 'OTP', 'TRANSACTIONS', 'UPDATES', 'PROMOTIONS', 'SPAM'];
export const CATEGORY_LABEL: Record<CategoryFilter, string> = {
  ALL: 'All', PERSONAL: 'Personal', OTP: 'OTP', TRANSACTIONS: 'Transactions',
  UPDATES: 'Updates', PROMOTIONS: 'Promotions', SPAM: 'Spam',
};

/** One line on what belongs in each category (empty states, Settings legend). */
export const CATEGORY_HINT: Record<CategoryFilter, string> = {
  ALL: 'Messages you receive will show up here.',
  PERSONAL: 'Chats with people.',
  OTP: 'Verification codes, ready to copy.',
  TRANSACTIONS: 'Bank, card and payment alerts.',
  UPDATES: 'Deliveries, bookings and account alerts.',
  PROMOTIONS: 'Offers and marketing messages.',
  SPAM: 'Messages that look like spam or scams.',
};

export type Thread = {
  threadId: number; address: string; name: string; photoUri: string | null;
  snippet: string; date: number; unread: number; category: Category | null; lastType: number;
  /** Every system thread in this conversation (several when one company uses several sender IDs). */
  threadIds: number[];
  /** Distinct sender addresses, newest first, e.g. ["JD-HDFCBK-S", "AX-HDFCBK"]. */
  senders: string[];
};

export type OtpSpan = {code: string; start: number; end: number};
export type MessageState = 'received' | 'sending' | 'sent' | 'delivered' | 'failed';

export type Message = {
  id: number; threadId: number; address: string; body: string; date: number; type: number;
  read: boolean; status: number; isMms: boolean; state: MessageState; otp?: OtpSpan; images: string[];
  name?: string;
  /** SIM (subscription) that sent or received it; -1 when unknown. */
  subId?: number;
  /** Sent by Do Not Disturb auto-reply. */
  autoReply?: boolean;
};

export type SimStatus = 'READY' | 'NO_SERVICE' | 'AIRPLANE_MODE' | 'NO_SMS';
export type Sim = {subId: number; slot: number; name: string; carrier: string; number: string; color: string; status: SimStatus};
/** selected differs from preferred when the preferred SIM cannot send. -1 when no SIM is listed. */
export type SimState = {sims: Sim[]; selected: number; preferred: number};

export type CategoryCount = {category: CategoryFilter; total: number; unread: number};
export type AppSettings = {keyboardOtp: boolean; otpOnLockScreen: boolean; smartReply: boolean; groupSenders: boolean};

export type InboxSwipe = 'delete' | 'read' | 'move' | 'select' | 'none';
export type BubbleSwipe = 'reply' | 'select' | 'none';
/** Swipe gesture settings, stored next to AppSettings (getSettings returns both). */
export type GestureSettings = {swipeEnabled: boolean; swipeLeft: InboxSwipe; swipeRight: InboxSwipe; bubbleSwipeRight: BubbleSwipe};

/** A recipient suggestion: one phone number of a contact, or a recent non-contact number (name ""). */
export type ContactSuggestion = {
  name: string; number: string; label: string; photoUri: string | null; recent: boolean; contactId: number;
  /** [start, end) offsets of the matched text, for highlighting. */
  nameRanges: [number, number][]; numberRanges: [number, number][];
};

export type DndPick = {name: string; number: string};
export type DndSettings = {
  enabled: boolean; autoReply: boolean; message: string;
  recipients: 'everyone' | 'contacts' | 'selected'; replyTo: DndPick[];
  /** 0: once per Do Not Disturb session. */
  replyAgainMinutes: number;
  onlyAllowed: boolean; allowed: DndPick[];
};
