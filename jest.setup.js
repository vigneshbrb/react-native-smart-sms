/* eslint-env jest */
/* Mocks for our TurboModules (no native runtime in Jest). */
const mockSub = {remove: jest.fn()};
jest.mock('./src/native/NativeSmsRole', () => ({
  __esModule: true,
  default: {
    isDefaultSmsApp: jest.fn(() => true),
    requestDefaultSmsApp: jest.fn(() => Promise.resolve(true)),
    openDefaultAppsSettings: jest.fn(),
    openAppNotificationSettings: jest.fn(),
    openAppSettings: jest.fn(),
    isAutofillEnabled: jest.fn(() => false),
    openAutofillSettings: jest.fn(),
    notificationsEnabled: jest.fn(() => true),
    getSystemColors: jest.fn(() => ({})),
  },
}));
jest.mock('./src/native/NativeMessages', () => ({
  __esModule: true,
  default: {
    getThreads: jest.fn(() => Promise.resolve([])),
    getMessages: jest.fn(() => Promise.resolve([])),
    categoryCounts: jest.fn(() => Promise.resolve([])),
    markThreadRead: jest.fn(() => Promise.resolve()),
    deleteMessage: jest.fn(() => Promise.resolve()),
    deleteThread: jest.fn(() => Promise.resolve()),
    getThreadIds: jest.fn(() => Promise.resolve([])),
    getMessageKeys: jest.fn(() => Promise.resolve([])),
    markThreadsRead: jest.fn(() => Promise.resolve()),
    markAllRead: jest.fn(() => Promise.resolve(0)),
    deleteThreads: jest.fn(ids => Promise.resolve(ids.length)),
    deleteMessages: jest.fn(keys => Promise.resolve(keys.length)),
    send: jest.fn(() => Promise.resolve(1)),
    retry: jest.fn(() => Promise.resolve()),
    search: jest.fn(() => Promise.resolve([])),
    setCategory: jest.fn(() => Promise.resolve()),
    startBackfill: jest.fn(),
    copyOtp: jest.fn(),
    smartReplies: jest.fn(() => Promise.resolve([])),
    getSettings: jest.fn(() => Promise.resolve({keyboardOtp: true, otpOnLockScreen: false, smartReply: true, groupSenders: true})),
    setSetting: jest.fn(() => Promise.resolve()),
    cancelNotifications: jest.fn(),
    lookupContact: jest.fn(a => Promise.resolve({name: a, photoUri: null})),
    searchContacts: jest.fn(() => Promise.resolve([])),
    getConversation: jest.fn(() => Promise.resolve(null)),
    onMessagesChanged: jest.fn(() => mockSub),
    onClassifyProgress: jest.fn(() => mockSub),
  },
}));
