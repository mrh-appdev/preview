#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[preflight] Checking compliance & build integrity..."

# 1. THIRD_PARTY_NOTICES must exist and include Tiptap
if [[ ! -f "THIRD_PARTY_NOTICES" ]]; then
  echo "ERROR: THIRD_PARTY_NOTICES is missing." >&2
  exit 1
fi
if ! grep -qi "Tiptap" "THIRD_PARTY_NOTICES"; then
  echo "ERROR: THIRD_PARTY_NOTICES must contain a Tiptap entry." >&2
  exit 1
fi
if ! grep -qi "MIT" "THIRD_PARTY_NOTICES"; then
  echo "ERROR: THIRD_PARTY_NOTICES must include MIT license text." >&2
  exit 1
fi

# 2. vendor/tiptap-note-editor.js must exist
if [[ ! -f "vendor/tiptap-note-editor.js" ]]; then
  echo "ERROR: vendor/tiptap-note-editor.js is missing." >&2
  exit 1
fi

# 3. Design System & UI Component files must exist
for f in "styles/tokens.css" "styles/components.css" "src/ui-components.js" "sw.js" "index.html"; do
  if [[ ! -f "$f" ]]; then
    echo "ERROR: Required file missing: $f" >&2
    exit 1
  fi
done

# 4. Ensure no external CDN script/link tags in index.html
if grep -E '<(script|link)[^>]+https?://' index.html >/dev/null 2>&1; then
  echo "ERROR: External CDN reference detected in index.html." >&2
  exit 1
fi

# 5. Ensure JavaScript syntax in src/ui-components.js and sw.js is valid, and CACHE_NAME is v6.4.11
node --check src/ui-components.js
node --check sw.js
if ! grep -q "CACHE_NAME = 'pocketcards-pwa-v6.4.11'" sw.js; then
  echo "ERROR: sw.js CACHE_NAME must match pocketcards-pwa-v6.4.11." >&2
  exit 1
fi
if ! grep -q "significant:6,major:4,minor:11" index.html; then
  echo "ERROR: index.html APP_VER must match 6.4.11." >&2
  exit 1
fi

# 6. Run multi-viewport Playwright regression suite
if ! command -v python3 >/dev/null 2>&1 || [[ ! -f "tests/regression.py" ]]; then
  echo "ERROR: python3 or tests/regression.py missing." >&2
  exit 1
fi
python3 -u tests/regression.py

echo "[preflight] All checks passed."
