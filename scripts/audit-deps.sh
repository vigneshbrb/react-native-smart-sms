#!/usr/bin/env bash
# local-data-privacy spec: fail if any analytics, ads, crash-reporting or telemetry library is present
# in the npm tree or the Android release runtime classpath.
set -euo pipefail
cd "$(dirname "$0")/.."
PATTERN='firebase|crashlytics|analytics|sentry|bugsnag|appcenter|amplitude|mixpanel|segment\.io|@segment|admob|play-services-ads|gms:play-services-measurement|com\.facebook\.android|flurry|datadog|newrelic|instabug|onesignal|io\.branch|appsflyer|adjust|clevertap|datatransport|firelog|telemetry'

fail=0
echo "== npm dependencies"
npm ls --all --parseable 2>/dev/null | sed 's#.*/node_modules/##' | sort -u > /tmp/smartsms-npm.txt || true
if grep -Ei "$PATTERN" /tmp/smartsms-npm.txt; then echo "FAIL: telemetry-like npm package found"; fail=1; else echo "OK"; fi

echo "== Android release runtime classpath"
if [ "${SKIP_GRADLE:-0}" != "1" ]; then
  (cd android && ./gradlew -q :app:dependencies --configuration releaseRuntimeClasspath) > /tmp/smartsms-gradle.txt
  if grep -Ei "$PATTERN" /tmp/smartsms-gradle.txt | grep -v "(n)"; then echo "FAIL: telemetry-like Android dependency found"; fail=1; else echo "OK"; fi
fi
exit $fail
