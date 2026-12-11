#!/usr/bin/env bash
# Deliver a fake incoming SMS to the running emulator: scripts/send-sms.sh <sender> <text...>
set -euo pipefail
sender="$1"; shift
adb emu sms send "$sender" "$*"
