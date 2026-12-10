#!/usr/bin/env bash
# Runs the Maestro suite on the booted oneplus13 AVD, injecting SMS with the emulator console.
# Prereqs: scripts/avd-oneplus13.sh, debug APK installed, Maestro CLI on PATH, Metro running.
set -euo pipefail
cd "$(dirname "$0")"
sms() { adb emu sms send "$1" "$2"; sleep 2; }
run() { echo "== $1"; maestro test "$1"; }

run smoke.yaml
run decline-role.yaml
run decline-notifications.yaml
run onboarding.yaml
sms HDFCBK "845210 is your OTP for login. Do not share it."
run otp-notification.yaml
run otp-thread.yaml
sms AX-HDFCBK "Rs 2,000 debited from A/c XX1234 on 10-Dec-25. Avl bal Rs 15,230.50"
sms JD-MYNTRA-P "Flat 50% off on shoes. Shop now https://myntr.it/x"
sms BZ-DELHVY-S "Your order is out for delivery"
run categories.yaml
sms 5551234567 "Are you coming for dinner tonight?"
run smart-reply.yaml
run messaging.yaml
run settings.yaml
for i in 1 2 3; do sms 555000000$i "Bulk test $i"; done
run bulk-actions.yaml
( sleep 6; sms VM-GOOGLE "Your Google verification code is 731904" ) &
run keyboard-otp.yaml
echo "All flows passed"
