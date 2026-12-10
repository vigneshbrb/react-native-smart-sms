# Proposal

## Why

Stock SMS apps bury OTPs inside notifications, mix promotions with personal and bank messages, and many "smart" SMS apps upload message content to the cloud. Smart SMS gives Android users a privacy-first messaging app that surfaces OTPs instantly (notification and keyboard), sorts messages automatically, and keeps every byte on the device.

## What Changes

- New React Native (New Architecture) Android app, `Smart SMS`, in this repo. Greenfield; no existing code or specs.
- Acts as the **default SMS app** (Android `RoleManager.ROLE_SMS`) for full read, send, receive and delete. User can hand the role back to the stock app at any time.
- UI follows the OS: Material You dynamic color, system font (OnePlus Sans / Roboto), system light/dark mode, native Android components and ripples. No custom brand theme.
- OTP detection on every incoming SMS, shown in a highlighted heads-up notification with the code in large text and a **Copy** action.
- OTP in keyboard suggestions as soon as it arrives:
  - Default: OTP copied to clipboard flagged sensitive, so Gboard and other keyboards show it as a suggestion chip. Auto-cleared after 60 s.
  - Opt-in: Android Autofill service with inline suggestions in the keyboard strip (Android 11+).
- Automatic category segregation via an open-source on-device classifier (Model Maker text classifier on LiteRT, Apache-2.0) plus a rule engine. Category tabs, with **All** as the default.
- On-device smart reply suggestions (keyword + on-device intent model mapped to curated templates) plus context chips (for example "Copy code" on OTP threads).
- Contacts permission for names and avatars; notifications permission for alerts.
- Local-only data: no `INTERNET` permission, no analytics, no cloud backup, encrypted local metadata store.
- Does not affect other apps: no accessibility service, no overlays, Autofill off by default, clipboard cleared only if it still holds our OTP.
- First test target: OnePlus 13 virtual device (AVD matching 1440×3168, ~510 dpi, Android 15 / API 35).
- Out of scope: RCS, MMS group chat beyond basic receive/display, iOS, cloud sync, backup/restore.

## Capabilities

### New Capabilities
- `sms-messaging`: default-SMS-role handling, conversation list, threads, send/receive/delete, selection mode with select all, bulk delete and mark (all) as read, contact name and photo resolution.
- `otp-detection`: extracting OTPs from incoming SMS and showing them in a highlighted notification.
- `otp-keyboard-suggestion`: surfacing a fresh OTP in keyboard suggestions via sensitive clipboard (default) and an opt-in Autofill service.
- `sms-categorization`: automatic on-device categories with an "All" default view.
- `smart-reply`: on-device reply suggestions in a conversation.
- `native-theming`: OS-driven colors, fonts, dark mode and components.
- `local-data-privacy`: data stays on device; no network, no backup, encrypted metadata.
- `app-permissions`: requesting and handling SMS role, contacts and notification permissions, and coexisting with other apps.

### Modified Capabilities
- None. No existing specs.

## Impact

- New code: React Native app (`/app` JS/TS), Android native Kotlin modules (SMS receiver, notification, clipboard, Autofill service, classifier, smart reply), Gradle config.
- Dependencies: React Native 0.8x (New Architecture), LiteRT (Apache-2.0), TensorFlow Lite (Apache-2.0), SQLCipher-backed SQLite, React Navigation.
- Android permissions: `RECEIVE_SMS`, `READ_SMS`, `SEND_SMS`, `RECEIVE_MMS`, `RECEIVE_WAP_PUSH`, `READ_CONTACTS`, `POST_NOTIFICATIONS`. Explicitly no `INTERNET`.
- Distribution: Google Play SMS/Call Log policy requires default-handler use, which this design meets.
- Testing: Android emulator with a OnePlus 13 hardware profile; emulator `sms send` console command for incoming SMS.
