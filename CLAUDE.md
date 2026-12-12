# Smart SMS

Android-only default SMS app: React Native 0.89 (New Architecture) UI over a Kotlin core. Privacy is the
product: it has no internet permission, and messages never leave the device.

## Rules that must not break

| Rule | Enforced by |
|---|---|
| No `INTERNET` / `ACCESS_NETWORK_STATE` in release, `allowBackup=false` | `verifyReleaseManifest` (Gradle) |
| A new permission is a product decision: ask the maintainer, then add it to `ALLOWED_PERMISSIONS` in `android/app/build.gradle` | same |
| No analytics, ads, crash-reporting or telemetry libraries (npm or Gradle). Nothing that needs a network | `scripts/audit-deps.sh` |
| Never log message bodies, addresses or OTPs. Kotlin logs go through `core/SecureLog`, not `android.util.Log` | `scripts/guard.js` (Log), review |
| Never set `fontFamily`; take colors from `useScheme()` tokens, not new hex literals | ESLint (fontFamily), review |
| SMS receive, OTP and notifications work with **no JS runtime**: that logic is Kotlin | review |
| The system Telephony provider is the source of truth. `MetadataDb` never stores message bodies | review |
| New code that writes to the SMS store checks the default-SMS role first (`requireRole()` in modules, `RoleState` in receivers) | review |
| Money alerts are never hidden or grouped | tests |

Changing a dependency: run `npm run notices` (fails on non-permissive licenses) and commit
`assets/THIRD_PARTY_NOTICES.txt`. Releases must be signed with the maintainer's key, never `debug.keystore`.

## Map

```
src/screens, src/components   UI (react-native-paper MD3)
src/data/api.ts               only JS entry point to native; types.ts holds shared shapes
src/native/Native*.ts         TurboModule specs (codegen source)
src/theme/                    Material You tokens, spacing, type scale
src/util/                     pure logic, unit tested
android/app/src/main/java/app/smartsms/
  core/      pure Kotlin logic (OTP, categories, transactions…), no Android UI, unit tested
  sms/       receivers, sender, IncomingPipeline (start here for "what happens on a new SMS")
  notify/    notifications and their actions
  data/      SMS provider, contacts, encrypted metadata DB, settings
  rn/        TurboModule implementations
  ml/, smartreply/, otp/, autofill/, work/
__tests__/                    Jest; native modules are mocked in jest.setup.js
android/app/src/test/         JUnit4 + Robolectric
e2e/                          Maestro flows (run.sh)
openspec/                     specs, design and change proposals
ml/                           training data and scripts for the two on-device models
```

`scripts/release.sh`, `scripts/publish-release.sh`, `release/` and `store/` belong to the maintainer.
Feature branches do not bump `versionCode`/`versionName` or touch `release/`.

## Commands

```bash
npm run verify          # guards, lint, types, Jest
npm run verify:android  # Kotlin unit tests (JDK 17)
npm start               # Metro, then: npm run android
```

## Adding a feature

1. Non-trivial features start with an OpenSpec change (the `openspec-propose` skill):
   `openspec/changes/<name>/`. Small fixes don't need one. The original build's specs are in
   `openspec/changes/add-smart-sms-android-app/`; read `design.md` there for why things are the way they are.
2. Put decisions in pure functions (`core/` or `src/util/`) and test them there.
3. Use the matching skill: `add-native-method`, `add-setting`, `tune-detection`, `run-on-emulator`,
   `verify-change`.
4. User-visible change: add a line under `## Unreleased` in `CHANGELOG.md`, and update the README feature
   table if it is a new capability.
5. Finish with `npm run verify`, plus `verify:android` if Kotlin or Gradle changed.

## Conventions

- TypeScript with single quotes, trailing commas, `arrowParens: avoid`. There is no CI and nothing
  checks formatting: match the file you are editing.
- Every touchable needs an `accessibilityLabel` and a 48 dp target; Jest and Maestro select by label,
  text or `testID`.
- Respect `reduceMotion` from `useScheme()` for any animation.
- A new TurboModule method needs a mock in `jest.setup.js`.
- `MetadataDb` is at version 1 with a no-op `onUpgrade`. A schema change must bump the version and write a
  real migration, or existing installs crash.
- Test data is made up. Never commit real SMS, phone numbers, keystores or `keystore.properties`.
