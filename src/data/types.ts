export type Category = 'PERSONAL' | 'OTP' | 'TRANSACTIONS' | 'UPDATES' | 'PROMOTIONS' | 'SPAM';
export type CategoryFilter = 'ALL' | Category;

export const CATEGORY_FILTERS: CategoryFilter[] = ['ALL', 'PERSONAL', 'OTP', 'TRANSACTIONS', 'UPDATES', 'PROMOTIONS', 'SPAM'];
export const CATEGORY_LABEL: Record<CategoryFilter, string> = {
  ALL: 'All', PERSONAL: 'Personal', OTP: 'OTP', TRANSACTIONS: 'Transactions',
  UPDATES: 'Updates', PROMOTIONS: 'Promotions', SPAM: 'Spam',
};

export type Thread = {
  threadId: number; address: string; name: string; photoUri: string | null;
  snippet: string; date: number; unread: number; category: Category | null; lastType: number;
};

export type OtpSpan = {code: string; start: number; end: number};
export type MessageState = 'received' | 'sending' | 'sent' | 'delivered' | 'failed';

export type Message = {
  id: number; threadId: number; address: string; body: string; date: number; type: number;
  read: boolean; status: number; isMms: boolean; state: MessageState; otp?: OtpSpan; images: string[];
  name?: string;
};

export type CategoryCount = {category: CategoryFilter; total: number; unread: number};
export type AppSettings = {keyboardOtp: boolean; otpOnLockScreen: boolean; smartReply: boolean};
