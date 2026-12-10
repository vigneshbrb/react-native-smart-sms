# Design

## Context

- Greenfield repo: only `openspec/` exists. No code, no existing specs.
- Requirements: see `proposal.md` and `specs/*`. Decisions already confirmed with the user: app takes the **default SMS role**; OTP keyboard suggestion uses **sensitive clipboard by default + opt-in Autofill**.
- Hard constraint from `local-data-privacy`: no `INTERNET` permission. Every library must work offline and must not merge a network permission into the manifest.
- First test target: OnePlus 13 (Snapdragon 8 Elite, 6.82" 1440×3168 ~510 dpi, OxygenOS 15 / Android 15). OnePlus publishes no official emulator image, so we emulate the hardware profile on a stock Google APIs Android 15 image.
- UI must follow the OS look (Material You + system font). This overrides any custom brand design system, including Vignesh design tokens, which apply only to non-app assets (docs, store listing art) if needed.

## Goals / Non-Goals

**Goals:**
- Native Android plumbing (SMS receive, notifications, clipboard, Autofill, ML) in Kotlin, exposed to React Native through TurboModules.
- SMS receive path works with the JS runtime not started (cold process), so OTP notification latency stays under 2 s.
- All ML inference on device, bundled models, offline.

**Non-Goals:**
- iOS build. RCS. Cloud sync, backup/restore. Custom keyboard (IME). Accessibility-service based OTP reading.
- Training a large classifier in this change: we ship a small model plus rules and improve later.

## Decisions

### D1. React Native 0.8x, New Architecture, bare (no Expo managed)
- Need custom Android components the default SMS role requires (`SmsDeliverReceiver`, `MmsWapPushReceiver`, `HeadlessSmsSendService`, `ComposeSmsActivity` intent filters), an `AutofillService` and no-INTERNET manifest control.
- Bare RN CLI + TurboModules (Kotlin) gives full manifest control.
- Alternative: Expo with config plugins. Rejected: Expo modules pull in network permissions and updates/dev-client tooling we would have to strip; more friction than benefit.

### D2. Native-first message pipeline
```
SMS_DELIVER broadcast ─► SmsDeliverReceiver (Kotlin)
   ├─ write to Telephony.Sms inbox (system store = source of truth)
   ├─ OtpExtractor ─► OtpNotifier (heads-up) + ClipboardOtp (if enabled) + OtpCache (10 min, in-memory + encrypted DB)
   ├─ Categorizer (rules → LiteRT classifier) ─► metadata DB
   ├─ MessageNotifier (MessagingStyle + RemoteInput + smart-reply choices)
   └─ emit event to JS if app is alive (TurboModule event emitter)
```
- Runs in `goAsync()` with a bounded worker; no JS involved, no foreground service.
- Alternative: Headless JS task. Rejected: cold-starting Hermes adds 500 ms–1.5 s and breaks the 2 s OTP target.

### D3. Storage
- System `Telephony` provider holds messages (required for default SMS app and for switching back without data loss).
- App metadata (category per thread/sender, user overrides, OTP records, settings) in SQLite encrypted with **SQLCipher** (`net.zetetic:sqlcipher-android`, BSD-style). Key generated once, wrapped by an Android Keystore AES key.
- JS reads via a native `MessagesModule` with paged queries; lists use `FlashList` for 10k+ rows.
- `android:allowBackup="false"`, `dataExtractionRules` excludes everything.
- Alternative: WatermelonDB / MMKV mirror of all messages. Rejected: duplicates sensitive data and drifts from the system store.

### D3a. Bulk actions
- Selection lives in JS as a set of keys (thread ids, or `s<id>`/`m<id>` message keys); a pure helper (`src/util/selection.ts`) owns toggle/select-all/prune logic and is unit tested.
- Select all asks native for every id in the current tab or thread (`getThreadIds`, `getMessageKeys`) so it covers unloaded pages, without loading bodies.
- Native batch methods run on the module's IO executor, chunk `IN (...)` clauses to 500 ids (SQLite variable limit), cancel the affected notifications and emit one `onMessagesChanged` per batch instead of one per item.
- Mark all as read on the All tab is a single provider update (`read=0` → `1`); on a category tab it uses that tab's thread ids.
- Alternative: deleting by looping single-item calls from JS. Rejected: N bridge round trips and N list refreshes.

### D4. OTP extraction
- Deterministic Kotlin extractor, unit-tested: normalize text → require OTP keyword (multi-language list incl. Hindi, Tamil, Telugu transliterations) → candidate regex `\b[A-Z0-9]{0,3}-?\d{4,8}\b` → reject amounts (Rs/₹/INR/$ context, decimals, commas), dates, times, phone numbers (10+ digits), masked account fragments (`XX1234`) → score by distance to keyword.
- Same logic powers in-thread OTP chip (exposed to JS) so behavior stays consistent.
- Alternative: SMS Retriever / User Consent API. Rejected: needs app-hash cooperation from senders (Retriever) or a per-app consent prompt in the *receiving* app (User Consent); neither works for "any app, any sender".

### D5. OTP in keyboard
- **Default — sensitive clipboard**: `ClipData` with `ClipDescription.EXTRA_IS_SENSITIVE=true` (API 33+; `android.content.extra.IS_SENSITIVE` on 24–32). Gboard and OEM keyboards show recent clipboard as a suggestion chip. A 60 s timer then checks the primary clip (label + value hash) and clears it only if it is still ours. Android 10+ blocks clipboard reads by background apps, so when the check cannot run we leave the clipboard alone; the sensitive flag masks previews and Android 13+ auto-expires clipboard contents. Never clobber user data.
- **Opt-in — AutofillService** (`SmsOtpAutofillService`): handles `onFillRequest`, matches fields with `autofillHints` `smsOTPCode`/`one-time-code`, or numeric fields with OTP-like ids/hints; returns a `Dataset` with an `InlinePresentation` when `InlineSuggestionsRequest` is present (Android 11+, shown in Gboard's strip), else a dropdown presentation. Reads only `OtpCache` (unexpired).
- Alternative: custom IME. Rejected: replaces user's keyboard, violates "no impact on other apps".
- Alternative: AccessibilityService auto-fill. Rejected: Play policy risk and over-broad access.

### D6. Categorization — open source, on device
- Stage 1 rules (fast, explainable): saved contact → Personal; OTP detected → OTP; India TRAI DLT header suffix (`-S` service, `-T` transactional, `-P` promotional, `-G` government) and bank/wallet sender list → Transactions/Updates/Promotions; user override table wins over everything.
- Stage 2 model: **LiteRT/TensorFlow Lite interpreter** (`com.google.ai.edge.litert:litert`, Apache-2.0; no transitive dependencies) running a bundled average-word-embedding/MobileBERT-lite `.tflite` trained with **MediaPipe Model Maker** on an in-repo synthetic labeled SMS corpus (`ml/data/`, generated from templates covering Indian and global bank, OTP, promotional, update, spam and personal messages); retrain later with real consented data without spec change. Used when rules are not decisive. Model ~1–5 MB in `assets/`, with its `vocab.txt`/`labels.txt` beside it; a Kotlin tokenizer reproduces Model Maker preprocessing (parity unit test). MediaPipe Tasks was rejected at build time: its `tasks-core` ships remote usage logging (Google datatransport/Clearcut), which the dependency audit forbids.
- Backfill via `WorkManager` (no network constraint, charging not required, batches of 500) with progress events to JS.
- Alternative: ML Kit (closed source, collects usage metrics through Play services). Rejected for openness and privacy.
- Alternative: on-device LLM (Gemma via MediaPipe LLM). Rejected: 1+ GB model, latency, battery.

### D7. Smart reply
- On-device **intent classifier + curated templates**: a second small Model Maker text classifier (same LiteRT runtime as D6, ~1 MB average-word-embedding) predicts the intent of the latest incoming message (yes/no question, time question, location question, greeting, thanks, apology, congrats, call request, ack-needed, other). Each intent maps to 3 curated replies in `smart-reply/templates`.
- A deterministic keyword intent detector runs first and is the fallback if the model is missing, so suggestions never depend on the model file.
- Guard rails in Kotlin: only for Personal threads with numeric senders; cap at 3; dedupe; English templates first (extendable per locale).
- Context chips (e.g. "Copy code") are rule-based and computed in JS from message metadata.
- Notification: `RemoteInput.setChoices()` with the same suggestions; `setAllowGeneratedReplies(false)` to avoid duplicating system-generated ones.
- Alternative: TensorFlow Lite 2017 smart-reply model. Rejected: needs custom C++ ops (NDK build), English-only, model host not reachable from the build environment.
- Alternative: ML Kit Smart Reply. Rejected (closed source, telemetry).

### D8. Native theming
- Colors: RN `PlatformColor('@android:color/system_accent1_600')` etc. mapped to a Material 3 role table (primary, onPrimary, surface, surfaceContainer…) in `theme/tokens.ts`; fallback static M3 baseline for API < 31. `Appearance` listener for live dark mode; re-read on `AppState` active for wallpaper changes.
- Components: `react-native-paper` v5 (MD3) fed with the dynamic token table, so Paper renders with system colors; ripple via `android_ripple`.
- Fonts: never set `fontFamily`; RN then uses the system default typeface, which is OnePlus Sans on OxygenOS. Type scale sizes from M3, scaled by system font scale (`allowFontScaling` on, `maxFontSizeMultiplier` 2).
- Edge-to-edge via `react-native-edge-to-edge` + `react-native-safe-area-context`; predictive back enabled with `android:enableOnBackInvokedCallback="true"`.
- Alternative: custom design system. Rejected by requirement.

### D9. Manifest hardening
- Gradle task `verifyNoInternetPermission` fails the release build if the merged manifest contains `INTERNET`/`ACCESS_NETWORK_STATE`; use `tools:node="remove"` for any library that adds them.
- Disable RN dev-only network features in release (Flipper not included; Metro only in debug — debug build *may* have INTERNET for Metro, release must not).
- Release log scrubbing: Kotlin `Log` wrapper no-ops in release; Hermes `console.*` stripped by Babel `transform-remove-console` in release.

### D10. OnePlus 13 virtual test device
- AVD: custom hardware profile `oneplus13` — 1440×3168, 510 dpi, 12 GB RAM setting reduced to 4 GB for emulator, Android 15 (API 35) Google APIs image (`x86_64` on Intel/AMD hosts, `arm64-v8a` on Apple Silicon/ARM CI).
- Incoming SMS via emulator console `sms send <sender> <text>` (`adb emu sms send`).
- Tests: Kotlin unit tests (OTP extractor, rules), Jest (JS), and Maestro flows on the AVD (open-source, YAML, no network needed at runtime) for onboarding, OTP notification, clipboard chip and category tabs.
- Later: real OnePlus 13 run for OxygenOS-specific behavior (battery optimization, OnePlus OTP shield, notification styling).

## Risks / Trade-offs

- [Gboard clipboard suggestions are keyboard-dependent and may be off by user setting] → Autofill opt-in as second path; in-notification Copy always works.
- [Clipboard auto-clear cannot verify contents when the app is backgrounded on Android 10+] → only clear when we can confirm the clip is ours; otherwise leave it. Sensitive flag still masks previews.
- [OxygenOS aggressive battery management may delay receivers] → SMS_DELIVER to the default SMS app is exempt-class broadcast; still verify on real device and prompt "Allow background activity" only if delays are observed.
- [OxygenOS has its own OTP features (e.g. OTP protection) that may conflict] → test on real device; app never assumes it is the only OTP surface.
- [Synthetic training data may not match real SMS] → rules stage handles DLT headers; user corrections persist; model can be retrained later without spec change.
- [Template replies feel generic] → curated per-intent sets, rotate by context; model can be swapped later behind the same module.
- [Default SMS role is a big ask; users may decline] → clear limited mode and easy role handback (spec `sms-messaging`).
- [Debug builds need INTERNET for Metro] → enforced only for release variant; CI checks release manifest.

## Migration Plan

- New app; no migration. Rollback for a user = switch default SMS app back; all messages stay in the system store.
- Uninstall removes app metadata only; messages remain.

## Open Questions

- Exact multi-language OTP keyword list beyond English and Hindi (can grow without spec change).
- Whether to ship the Play Store build now or sideload APK first (does not change specs or tasks beyond a release step).
