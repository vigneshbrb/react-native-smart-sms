#!/usr/bin/env bash
# smart-sms pre-commit: privacy guards and lint on staged files. Install with `npm run hooks`.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
[[ -f scripts/guard.js ]] || exit 0 # an older branch without it
node scripts/guard.js --staged
files=()
while IFS= read -r f; do files+=("$f"); done < <(git diff --cached --name-only --diff-filter=ACMR -- '*.ts' '*.tsx' '*.js')
if ((${#files[@]})); then npx --no-install eslint "${files[@]}"; fi
