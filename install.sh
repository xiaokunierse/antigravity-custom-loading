#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRESET="xiaokun"
ASAR_PATH="/Applications/Antigravity.app/Contents/Resources/app.asar"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --preset)
      PRESET="${2:-xiaokun}"
      shift 2
      ;;
    xiaokun|amara|antigravity)
      PRESET="$1"
      shift
      ;;
    *)
      ASAR_PATH="$1"
      shift
      ;;
  esac
done

BACKUP_PATH="${ASAR_PATH}.bak"
TMP_OUT="${REPO_DIR}/app.asar.patched"

if [[ ! -f "$ASAR_PATH" ]]; then
  echo "[ERROR] Antigravity app.asar not found: $ASAR_PATH" >&2
  exit 1
fi

echo "[1/4] Patching app.asar (preset: ${PRESET})..."
python3 "${REPO_DIR}/scripts/patch_asar.py" \
  --asar "$ASAR_PATH" \
  --overlay "${REPO_DIR}/src/loadingOverlay.js" \
  --out "$TMP_OUT" \
  --preset "$PRESET"

echo "[2/4] Closing Antigravity if running..."
pkill -x "Antigravity" 2>/dev/null || true
sleep 1

echo "[3/4] Backing up original app.asar and installing..."
if ! grep -qa "__agyHubReady" "$ASAR_PATH"; then
  cp "$ASAR_PATH" "$BACKUP_PATH"
  echo "      Backup saved to: $BACKUP_PATH"
fi
mv "$TMP_OUT" "$ASAR_PATH"

echo "[4/4] Launching Antigravity..."
if [[ "$(uname)" == "Darwin" ]]; then
  open -a "Antigravity" || true
fi
echo "[OK] Done! (preset: ${PRESET})"
