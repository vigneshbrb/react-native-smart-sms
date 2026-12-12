#!/usr/bin/env bash
# Publishes a version on the GitHub Releases page: tag v<version>, notes from CHANGELOG.md, APK and zip attached.
#
#   npm run publish-release                 the version in android/app/build.gradle, files from release/, tag HEAD
#   scripts/publish-release.sh 1.2.0 --target <commit> --notes-only    an older version: notes, no build
#
# Only the latest release keeps a build: after publishing one with its APK, the APK and zip are removed from every
# other release (their notes stay). Run it after `npm run release` and after pushing, so the tagged commit exists on
# GitHub. It never replaces a release that already exists.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

VERSION=""; TARGET=""; APK=release/SmartSMS-arm64.apk; ZIP=release/SmartSMS-arm64.apk.zip; NOTES_ONLY=false
while [[ $# -gt 0 ]]; do
  case "$1" in
    --target) TARGET="$2"; shift 2 ;;
    --notes-only) NOTES_ONLY=true; shift ;;
    -*) echo "Unknown option $1" >&2; exit 1 ;;
    *) VERSION="$1"; shift ;;
  esac
done
[[ -n "$VERSION" ]] || VERSION="$(sed -n 's/.*versionName "\(.*\)".*/\1/p' android/app/build.gradle | head -1)"
[[ -n "$TARGET" ]] || TARGET="$(git rev-parse HEAD)"
TARGET="$(git rev-parse "$TARGET^{commit}")"
TAG="v$VERSION"

# The notes are the CHANGELOG section "## <version> — <date>", up to the next "## ".
NOTES="$(awk -v v="$VERSION" '
  /^## / { if (on) exit; split($0, a, " "); on = (a[2] == v); next }
  on' CHANGELOG.md)"
if [[ -z "${NOTES//[$'\n ']/}" ]]; then
  echo "CHANGELOG.md has no \"## $VERSION\" section. Add the release notes first." >&2
  exit 1
fi
if ! $NOTES_ONLY; then
  for f in "$APK" "$ZIP"; do [[ -s "$f" ]] || { echo "Missing $f (run npm run release first)." >&2; exit 1; }; done
  if ! grep -q "^Smart SMS $VERSION " release/BUILD.txt; then
    echo "release/BUILD.txt is not a $VERSION build. Run npm run release first." >&2
    exit 1
  fi
  bash scripts/check-signing.sh "$APK"
fi
if ! git branch -r --contains "$TARGET" | grep -q .; then
  echo "Commit ${TARGET:0:7} is not on GitHub yet. Push it first." >&2
  exit 1
fi
if gh release view "$TAG" >/dev/null 2>&1; then
  echo "Release $TAG already exists: $(gh release view "$TAG" --json url -q .url)" >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
DATE_TITLE="$(grep -m1 "^## $VERSION " CHANGELOG.md | sed 's/^## [^ ]* — //')"
TITLE="Smart SMS $VERSION${DATE_TITLE:+ ($DATE_TITLE)}"

if $NOTES_ONLY; then
  printf '%s\n\n_Only the latest release has a download. Get it from the Latest release on this page._\n' "$NOTES" > "$TMP/notes.md"
  gh release create "$TAG" --target "$TARGET" --title "$TITLE" --notes-file "$TMP/notes.md" --latest=false
  exit 0
fi

# Versioned asset names, so a download says which version it is.
cp "$APK" "$TMP/SmartSMS-$VERSION-arm64.apk"
cp "$ZIP" "$TMP/SmartSMS-$VERSION-arm64.apk.zip"
{
  printf '%s\n\n' "$NOTES"
  printf '### Download\n'
  printf -- '- `SmartSMS-%s-arm64.apk` (%s): install on any 64-bit Android phone (Android 8.0 or later).\n' "$VERSION" "$(du -h "$APK" | cut -f1 | tr -d ' ')"
  printf -- '- `SmartSMS-%s-arm64.apk.zip`: the same APK zipped, for apps that block `.apk` files.\n' "$VERSION"
  printf -- '- SHA-256 of the APK: `%s`\n' "$(shasum -a 256 "$APK" | cut -d' ' -f1)"
} > "$TMP/notes.md"

gh release create "$TAG" "$TMP/SmartSMS-$VERSION-arm64.apk" "$TMP/SmartSMS-$VERSION-arm64.apk.zip" \
  --target "$TARGET" --title "$TITLE" --notes-file "$TMP/notes.md" --latest

# Keep only the latest build: older releases keep their notes but lose their APK and zip.
for old in $(gh release list --limit 200 --json tagName -q '.[].tagName'); do
  [[ "$old" == "$TAG" ]] && continue
  for asset in $(gh release view "$old" --json assets -q '.assets[].name | select(endswith(".apk") or endswith(".apk.zip"))'); do
    echo "Removing $asset from $old"
    gh release delete-asset "$old" "$asset" --yes
  done
done
