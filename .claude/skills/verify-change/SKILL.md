---
name: verify-change
description: Check a change in this repo before committing or opening a pull request - which tests to run for which files, and how to read common failures. Use after editing code, or when asked to test, verify or "check this works".
---

# Verify a change

Look at `git status` and `git diff --stat`, then run what matches:

| Changed | Run |
|---|---|
| anything | `npm run verify` (guards, ESLint, `tsc`, Jest) |
| `android/**` Kotlin or Gradle | `npm run verify:android` |
| `AndroidManifest.xml` or dependencies | `cd android && ./gradlew :app:verifyReleaseManifest` and `scripts/audit-deps.sh` |
| screens, notifications, SMS handling | also the `run-on-emulator` skill |

Run one test: `npx jest __tests__/money.test.ts`, or
`cd android && ./gradlew testDebugUnitTest --tests 'app.smartsms.core.OtpExtractorTest'`.

## Common failures

- Robolectric download rate-limited: add
  `-ProbolectricRepo=https://maven-central.storage-download.googleapis.com/maven2`.
- `SDK location not found`: create `android/local.properties` with `sdk.dir=...`.
- Jest "TurboModuleRegistry ... could not be found" or "x is not a function" on a native call: the method is
  missing from the mock in `jest.setup.js`.
- Snapshot failure in `tokens` or `fontScale`: update with `-u` only if the visual change was intended.

Report what you ran and what failed, with output. Say so if something was not run.
