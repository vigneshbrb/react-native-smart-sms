# Tasks

## 1. Project scaffold and OnePlus 13 test device

- [ ] 1.1 Scaffold bare React Native 0.8x app (TypeScript, New Architecture, Hermes) at repo root; verify `npx react-native run-android` launches the starter screen on an emulator
- [x] 1.2 Add `minSdk 26`, `targetSdk 35`, Kotlin, and TurboModule codegen config; verify `./gradlew :app:assembleDebug` succeeds
- [ ] 1.3 Add `scripts/avd-oneplus13.sh` that creates the `oneplus13` AVD (1440×3168, 510 dpi, API 35 Google APIs, x86_64/arm64 by host); verify the script creates and boots the AVD and `adb shell wm size` reports 1440x3168
- [ ] 1.4 Add Jest, Kotlin unit test (JUnit5 + Robolectric) and Maestro setup with one smoke flow; verify `npm test`, `./gradlew testDebugUnitTest` and `maestro test e2e/smoke.yaml` pass on the AVD
- [ ] 1.5 Document setup, AVD and test commands in `README.md`; verify a clean checkout follows it to a running app

## 2. Privacy hardening (local-data-privacy)

- [x] 2.1 Set `allowBackup=false`, add `dataExtractionRules` excluding all data; verify with a unit test parsing the merged release manifest
- [x] 2.2 Add Gradle task `verifyNoInternetPermission` wired into `assembleRelease`, plus `tools:node="remove"` for INTERNET/ACCESS_NETWORK_STATE in release; verify the task fails when INTERNET is injected and passes otherwise
- [ ] 2.3 Add release log scrubbing (Kotlin log wrapper no-op in release, Babel `transform-remove-console`); verify release build logcat shows no message text during an `adb emu sms send` test
- [ ] 2.4 Add SQLCipher metadata DB with Keystore-wrapped key and schema (thread_category, sender_override, otp_record, settings); verify instrumentation test that the DB file is unreadable as plain SQLite
- [x] 2.5 Add dependency audit script that fails on analytics/ads/crash/telemetry packages (npm + Gradle); verify it runs in CI and passes

## 3. Native theming (native-theming)

- [ ] 3.1 Build `theme/tokens.ts` mapping Material 3 roles to `PlatformColor('@android:color/system_*')` with API < 31 fallback; verify Jest snapshot of light/dark token tables
- [ ] 3.2 Wire `react-native-paper` MD3 theme from tokens, `Appearance` + `AppState` listeners for live dark mode and wallpaper changes; verify on AVD that toggling dark mode switches the app without restart
- [ ] 3.3 Enable edge-to-edge, safe-area insets and predictive back; verify Maestro screenshot shows content not hidden under system bars with gesture nav
- [ ] 3.4 Ensure no `fontFamily` anywhere (ESLint rule) and font scale up to 2×; verify lint passes and a Maestro run at font scale 2.0 shows no clipped list rows
- [ ] 3.5 Add accessibility labels and 48 dp targets to shared components; verify with Jest tests asserting `accessibilityLabel` and an Android accessibility scanner pass on the AVD

## 4. Permissions and onboarding (app-permissions)

- [ ] 4.1 Declare default-SMS-app components (SMS_DELIVER receiver, WAP_PUSH receiver, HeadlessSmsSendService, compose activity intent filters) and the permission set; verify the AVD lists Smart SMS in Settings › Default apps › SMS
- [ ] 4.2 Implement `RoleModule` (request ROLE_SMS, query held, open change-default settings) and onboarding screens with rationale in order: SMS role, notifications, contacts; verify Maestro flow grants all three on a fresh install
- [ ] 4.3 Implement limited mode banners for declined role, notifications or contacts with settings deep links; verify Maestro flows for each denial path
- [ ] 4.4 Implement role-loss handling (stop writes/notifications, prompt on resume); verify by switching default to Google Messages on AVD and sending an SMS: no Smart SMS notification
- [x] 4.5 Add manifest permission audit test (only allowed permissions present); verify it passes on release merged manifest

## 5. Core messaging (sms-messaging)

- [ ] 5.1 Implement `SmsDeliverReceiver` writing to `Telephony.Sms` inbox using `goAsync()`; verify `adb emu sms send 5551234 hello` stores the message (query via instrumentation test)
- [ ] 5.2 Implement `MessagesModule` with paged thread list, thread messages, unread counts, mark-read, delete, and change events; verify Kotlin instrumentation tests on seeded data
- [ ] 5.3 Build conversation list screen (FlashList, name, preview, time, unread badge, reorder on new message); verify Maestro flow with 3 senders
- [ ] 5.4 Build thread screen with sent/received bubbles, delivery status and mark-read on open; verify Maestro flow
- [ ] 5.5 Implement send with multipart split, sent/delivered PendingIntents, failed state + retry; verify on AVD send/delivered status and airplane-mode failure path
- [ ] 5.6 Implement delete message / conversation with confirmation; verify Maestro flow and store query
- [ ] 5.7 Implement contact resolution (name, photo, cached, permission-aware); verify Jest + instrumentation tests with and without READ_CONTACTS
- [ ] 5.8 Implement search over body and sender with highlight; verify Maestro search flow
- [ ] 5.9 Implement MMS receive and display (text + image), no RCS; verify with an MMS PDU test fixture in instrumentation test
- [ ] 5.10 Implement `MessageNotifier` (MessagingStyle, per-conversation channel group, open-thread intent); verify notification appears within 2 s with app process killed (`adb shell am kill`)
- [ ] 5.11 Add native bulk APIs (`deleteThreads`, `deleteMessages` by key, `markThreadsRead`, `markAllRead(category)`, `getThreadIds(category)`, `getMessageKeys(threadId)`) chunked to SQLite limits, one change event per batch; verify Kotlin unit tests for chunking/key parsing and instrumentation test on seeded data
- [ ] 5.12 Add selection mode to conversation list and thread (long-press to start, tap to toggle, Select all incl. unloaded items, Mark read, Delete with count confirmation, Back exits, cleared on tab change) and "Mark all as read" menu; verify Jest tests for selection logic and Maestro flow `e2e/bulk-actions.yaml`

## 6. OTP detection and notification (otp-detection)

- [x] 6.1 Implement `OtpExtractor` (keywords incl. Hindi, candidate regex, reject amounts/dates/times/phones/masked accounts, scoring); verify a unit-test corpus of ≥100 real-format samples passes with zero false positives on the negative set
- [ ] 6.2 Implement `OtpNotifier` heads-up notification (OTP as large title, sender, Copy action, lock-screen public version without code, 10 min timeout, dismiss on copy/open); verify on AVD with `adb emu sms send` and lock-screen check
- [ ] 6.3 Add "Show OTP on lock screen" setting; verify toggle changes lock-screen content on AVD
- [ ] 6.4 Expose extractor to JS and add OTP chip in message bubble with tap-to-copy; verify Jest + Maestro flow
- [x] 6.5 Implement `OtpCache` with 10 min expiry and purge from encrypted DB; verify unit test with fake clock

## 7. OTP keyboard suggestion (otp-keyboard-suggestion)

- [ ] 7.1 Implement `ClipboardOtp` (sensitive flag API-aware, 60 s verify-then-clear, skip when unreadable) and "Keyboard OTP suggestion" setting (default on); verify Robolectric tests for owned/foreign/unreadable clip cases
- [ ] 7.2 Verify on AVD with Gboard: open a login field in Chrome, send OTP SMS, OTP chip appears in Gboard strip within 2 s (Maestro flow + screenshot)
- [ ] 7.3 Implement `SmsOtpAutofillService` (field matching by autofill hints/OTP heuristics, inline presentation on API 30+, dropdown fallback, unexpired OTP only); verify instrumentation test with a sample OTP form activity
- [ ] 7.4 Add "Enable Autofill OTP" setting with replace-provider disclosure dialog and system settings deep link; verify Maestro flow and that no prompt appears outside settings
- [ ] 7.5 Verify expired OTP (>10 min) is not offered by clipboard or Autofill via fake-clock tests

## 8. Categorization (sms-categorization)

- [x] 8.1 Implement rule stage (contact → Personal, OTP, DLT header suffixes -S/-T/-P/-G, bank/wallet sender list, user override); verify unit tests per rule
- [ ] 8.2 Generate synthetic labeled SMS corpus (`ml/data/`) and train text classifier with MediaPipe Model Maker (`ml/train_classifier.py`, documented), export `.tflite` ≤5 MB into `assets/`; verify held-out accuracy reported in `ml/README.md`
- [ ] 8.3 Integrate the classifier (LiteRT interpreter + Kotlin tokenizer) in `Categorizer` behind rules; verify unit/instrumentation tests and <200 ms per message on AVD benchmark
- [ ] 8.4 Implement WorkManager backfill for existing messages with progress events; verify 10,000 seeded messages classify while the All tab stays responsive
- [ ] 8.5 Build category tabs/chips with "All" default and per-category unread counts; verify Maestro flow launches on All and filters correctly
- [ ] 8.6 Implement "Move to category" with sender override persistence; verify Maestro flow and a new SMS from same sender lands in chosen category
- [ ] 8.7 Spam handling: silent notification, spam label in All; verify on AVD

## 9. Smart reply (smart-reply)

- [ ] 9.1 Implement `SmartReplyModule`: keyword intent detector + on-device intent model (trained via `ml/train_intent.py` on synthetic data) + curated templates, guard rails (Personal + numeric sender, max 3, dedupe); verify unit tests and <300 ms latency benchmark
- [ ] 9.2 Show suggestion chips above compose; tap fills compose without sending; "Copy code" chip for OTP threads; verify Jest + Maestro flows
- [ ] 9.3 Add RemoteInput reply with suggestion choices to Personal notifications and send on tap; verify on AVD reply from notification updates the thread
- [ ] 9.4 Add smart reply on/off setting; verify chips and notification choices disappear when off

## 10. Integration on OnePlus 13 AVD

- [ ] 10.1 Run full Maestro suite on `oneplus13` AVD (onboarding → receive → OTP notification → Gboard chip → categories → smart reply → role handback); verify all flows pass and attach report
- [ ] 10.2 Run airplane-mode end-to-end (receive, classify, OTP, smart reply all work offline); verify flow passes
- [ ] 10.3 Run 24 h idle battery check (`adb shell dumpsys batterystats`, no wake locks/foreground services); verify report shows none
- [x] 10.4 Build release APK; verify `verifyNoInternetPermission`, permission audit and dependency audit pass

## Workflow follow-up

- Repeat 10.1 on a physical OnePlus 13 (OxygenOS battery management, OnePlus OTP features, notification styling).
- Archive the change after review.
