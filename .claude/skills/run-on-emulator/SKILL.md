---
name: run-on-emulator
description: Build and run the app on an Android emulator, send it fake SMS, screenshot it and run the Maestro end-to-end flows.
---

# Run on an emulator

1. `scripts/avd-oneplus13.sh` (creates and boots the AVD; needs `ANDROID_HOME` and the SDK
   command-line tools). Any API 26+ emulator also works; if `adb devices` already lists one, use it.
2. `npm start` in the background, then `npm run android`.
3. In the app, grant the default-SMS role, notifications and contacts.
4. Send messages: `scripts/send-sms.sh <sender> <text...>`, for example
   - `scripts/send-sms.sh HDFCBK "845210 is your OTP for login"` (OTP)
   - `scripts/send-sms.sh AX-HDFCBK "Rs 2,000 debited from A/c XX1234"` (transaction)
   - `scripts/send-sms.sh 5551234567 "Are you coming tonight?"` (personal, smart replies)
5. Screenshot: `adb exec-out screencap -p > /tmp/screen.png`. Logs: `adb logcat '*:W'`.
6. End to end: `e2e/run.sh` (needs Maestro and Metro). One flow: `maestro test e2e/smoke.yaml`.

Use only an emulator for this: the flows delete messages. Never run them against a real phone.
