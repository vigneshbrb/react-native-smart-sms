#!/usr/bin/env bash
# Adds the pre-commit hook. It goes beside Git LFS's hooks (core.hooksPath would hide them).
set -euo pipefail
cd "$(dirname "$0")/.."
dir="$(git rev-parse --git-path hooks)"
mkdir -p "$dir"
hook="$dir/pre-commit"
if [[ -e "$hook" ]] && ! grep -q 'scripts/pre-commit.sh' "$hook"; then
  echo "$hook already exists. Add this line to it: bash scripts/pre-commit.sh" >&2
  exit 1
fi
printf '#!/usr/bin/env bash\nroot="$(git rev-parse --show-toplevel)"\n[ -f "$root/scripts/pre-commit.sh" ] || exit 0\nexec bash "$root/scripts/pre-commit.sh"\n' > "$hook"
chmod +x "$hook"
echo "Installed $hook"
