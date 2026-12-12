# Smart SMS

A privacy-first Android SMS app in React Native (New Architecture). It surfaces OTPs instantly (highlighted
notification + keyboard suggestion), sorts messages into categories on the device, and suggests replies,
with no internet permission at all.

Spec and design: `openspec/changes/add-smart-sms-android-app/`.
Want to add a feature? See [CONTRIBUTING.md](CONTRIBUTING.md).

## Features

| Area | What it does |
|---|---|
| Default SMS app | Receive, send (multipart, delivery status, retry), delete, search, MMS display. Hand back the role any time. No RCS. |
| OTP | Native extractor → heads-up notification with the code as the title + **Copy**. Hidden on lock screen by default. Auto-dismiss after 10 min. |
| Keyboard OTP | Default: OTP copied as a *sensitive* clip so Gboard shows it in the suggestion strip, then cleared after 60 s if still ours. Opt-in: Autofill service with inline keyboard suggestions (Android 11+). |
| Categories | Rules (contacts, OTP, India DLT header suffixes, keywords) then an on-device LiteRT classifier. **All** is the default tab. User moves persist per sender. |
| Smart reply | Keyword intents + on-device LiteRT intent model → curated replies. Personal threads only. In-thread chips and notification reply choices. |
| Look | Material You dynamic colors from the system, system font (OnePlus Sans on OxygenOS), live dark mode, edge-to-edge, predictive back. |
| Privacy | No `INTERNET` in release, no analytics, no backup, SQLCipher metadata with a Keystore-wrapped key, no message content in release logs. |

## Requirements

- Node ≥ 22.11, JDK 17, Android SDK (platform 37, build-tools 37), NDK (auto-installed by Gradle).
- For the emulator: hardware acceleration (KVM on Linux, HVF on macOS, WHPX on Windows).
- For E2E: [Maestro](https://maestro.mobile.dev) CLI.

## Setup

```bash
npm install
```

```bash
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
```

## OnePlus 13 virtual device

OnePlus publishes no emulator image. `scripts/avd-oneplus13.sh` creates an Android 15 (API 35) Google APIs
emulator with the OnePlus 13 screen (1440×3168, 510 dpi) and boots it.

```bash
scripts/avd-oneplus13.sh
```

```bash
adb shell wm size
```

Expect `Physical size: 1440x3168`.

## Run

```bash
npm start
```

```bash
npm run android
```

Send a fake SMS to the emulator:

```bash
scripts/send-sms.sh HDFCBK "845210 is your OTP for login. Do not share it."
```

## Test

| Suite | Command |
|---|---|
| Everything JS (guards, lint, types, Jest) | `npm run verify` |
| JS unit (Jest) | `npm test` |
| Lint (bans `fontFamily`) | `npm run lint` |
| Types | `npx tsc --noEmit` |
| Kotlin unit (JUnit4 + Robolectric) | `cd android && ./gradlew testDebugUnitTest` (if Maven Central rate-limits Robolectric: add `-ProbolectricRepo=https://maven-central.storage-download.googleapis.com/maven2`) |
| Release manifest audit | `cd android && ./gradlew :app:verifyReleaseManifest` (also runs on every `assembleRelease`) |
| Dependency audit | `scripts/audit-deps.sh` |
| E2E on the AVD | `e2e/run.sh` |

## Release build

```bash
cd android && ./gradlew assembleRelease
```

The build fails if the merged manifest gains a network permission, a permission outside the allowed set,
or enables backup. Without `android/keystore.properties` the build is signed with the public debug key: fine for local
testing, but `npm run release` refuses it. Releases up to 1.4.0 were signed this way; see
[SECURITY.md](SECURITY.md).

## Security

Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE). Licenses of the software inside the app:
[THIRD_PARTY_NOTICES.txt](android/app/src/main/assets/THIRD_PARTY_NOTICES.txt), which also ships in the APK.

## Models

See `ml/README.md`. Both models are trained on a synthetic corpus; rules stay the primary signal.
