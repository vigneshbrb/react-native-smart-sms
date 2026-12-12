#!/usr/bin/env bash
# Fails if an APK is signed with the Android debug key. That key is public (android/app/debug.keystore), so anyone
# could sign an "update" that replaces the app and inherits its SMS access and data.
#   scripts/check-signing.sh path/to.apk
set -euo pipefail
apk="${1:?usage: check-signing.sh <apk>}"
root="$(cd "$(dirname "$0")/.." && pwd)"
sdk="$(sed -n 's/^sdk.dir=//p' "$root/android/local.properties" 2>/dev/null || true)"
sdk="${sdk:-${ANDROID_HOME:-}}"
signer="${APKSIGNER:-$(ls -d "$sdk"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1)}"
# Fail closed: an APK that cannot be checked is not published.
[[ -n "$signer" ]] || { echo "apksigner not found; set ANDROID_HOME." >&2; exit 2; }
certs="$("$signer" verify --print-certs "$apk")" || { echo "$apk: signature does not verify." >&2; exit 2; }
if grep -q "CN=Android Debug" <<<"$certs"; then
  echo "$apk is signed with the Android debug key. Set up android/keystore.properties (see store/RELEASE.md)." >&2
  exit 1
fi
