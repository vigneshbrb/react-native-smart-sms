#!/usr/bin/env bash
# Builds the release APK (arm64) from the current commit and commits it, with a zip, to release/.
#
#   npm run release            tests, build, copy to release/, commit
#   npm run release -- --no-commit   same, but leave the files uncommitted
#   npm run publish-release    after pushing: GitHub release v<version> with the CHANGELOG notes, APK and zip
#
# The APK and zip keep fixed names (release/SmartSMS-arm64.apk and .apk.zip), so each release replaces the last
# one; release/BUILD.txt records the version, the source commit and checksums. The zip is for apps that refuse
# .apk attachments. Needs android/keystore.properties: a debug-signed APK is refused.
# Both files are stored in Git LFS (see .gitattributes), so clones only fetch the release they check out.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
COMMIT=true
[[ "${1:-}" == "--no-commit" ]] && COMMIT=false

# Without LFS the APK would go into plain git history and every clone would carry every release.
if ! git lfs version >/dev/null 2>&1; then
  echo "Git LFS is required for release/ (brew install git-lfs)." >&2
  exit 1
fi
git lfs install --local >/dev/null
if [[ "$(git check-attr filter -- release/SmartSMS-arm64.apk | sed 's/.*: //')" != lfs ]]; then
  echo "release/*.apk is not tracked by LFS; check .gitattributes." >&2
  exit 1
fi

if ! git diff --quiet HEAD -- . ':!release'; then
  echo "Uncommitted changes outside release/. Commit them first so the APK matches a commit." >&2
  exit 1
fi
SRC="$(git rev-parse --short HEAD)"
VERSION="$(sed -n 's/.*versionName "\(.*\)".*/\1/p' android/app/build.gradle | head -1)"
CODE="$(sed -n 's/.*versionCode \([0-9]*\).*/\1/p' android/app/build.gradle | head -1)"
# Every release ships with notes; publish-release.sh puts this section on the GitHub release.
if ! grep -q "^## $VERSION " CHANGELOG.md; then
  echo "CHANGELOG.md has no \"## $VERSION\" section. Bump versionName/versionCode and write the notes first." >&2
  exit 1
fi

# Checked again on the built APK; this just fails before the slow build.
if [[ ! -f android/keystore.properties ]]; then
  echo "No android/keystore.properties: the build would be signed with the public debug key. See store/RELEASE.md." >&2
  exit 1
fi

echo "== Tests"
npx jest --testPathIgnorePatterns '/.claude/' --silent
(cd android && ./gradlew :app:testDebugUnitTest -q)

echo "== Building release APK $VERSION ($SRC)"
(cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a -q)
APK=android/app/build/outputs/apk/release/app-release.apk
[[ -f "$APK" ]] || { echo "No APK at $APK" >&2; exit 1; }
bash scripts/check-signing.sh "$APK"

mkdir -p release
OUT=release/SmartSMS-arm64.apk
cp "$APK" "$OUT"
rm -f "$OUT.zip"
(cd release && zip -q -9 SmartSMS-arm64.apk.zip SmartSMS-arm64.apk)

sha() { shasum -a 256 "$1" | cut -d' ' -f1; }
cat > release/BUILD.txt <<EOF
Smart SMS $VERSION (versionCode $CODE), arm64-v8a release build
Source commit: $(git rev-parse HEAD)
Built: $(date -u +%Y-%m-%dT%H:%M:%SZ)

SmartSMS-arm64.apk      $(du -h "$OUT" | cut -f1 | tr -d ' ')  sha256 $(sha "$OUT")
SmartSMS-arm64.apk.zip  $(du -h "$OUT.zip" | cut -f1 | tr -d ' ')  sha256 $(sha "$OUT.zip")
EOF
cat release/BUILD.txt

if $COMMIT; then
  git add release/SmartSMS-arm64.apk release/SmartSMS-arm64.apk.zip release/BUILD.txt
  git commit -q -m "Release $VERSION ($SRC): APK and zip"
  echo "== Committed $(git rev-parse --short HEAD). Push, then: npm run publish-release"
fi
