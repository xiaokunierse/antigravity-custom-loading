#!/usr/bin/env bash
set -euo pipefail

ASAR_PATH="${1:-/Applications/Antigravity.app/Contents/Resources/app.asar}"
BACKUP_PATH="${ASAR_PATH}.bak"

if [[ ! -f "$BACKUP_PATH" ]]; then
  echo "[ERROR] Backup not found: $BACKUP_PATH" >&2
  exit 1
fi

pkill -x "Antigravity" 2>/dev/null || true
sleep 1
cp "$BACKUP_PATH" "$ASAR_PATH"
echo "[OK] Restored original Antigravity loading screen."
if [[ "$(uname)" == "Darwin" ]]; then
  open -a "Antigravity" || true
fi
