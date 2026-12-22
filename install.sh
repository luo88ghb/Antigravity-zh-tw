#!/usr/bin/env bash
# Antigravity Desktop 繁體中文化 — Linux (Ubuntu .deb) 一鍵部署腳本
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
echo "=== Antigravity Desktop 繁體中文化部署 (Linux) ==="

# 1. 檢查 Node.js（需 v22 以上以支援內建 WebSocket）
if ! command -v node >/dev/null 2>&1; then
  echo "錯誤：找不到 Node.js，請先安裝 Node.js (v22 以上) 後再執行。" >&2
  exit 1
fi
NODE_BIN="$(command -v node)"
NODE_MAJOR="$("$NODE_BIN" -e "console.log(process.versions.node.split('.')[0])")"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "錯誤：Node.js 版本過舊（目前 v$NODE_MAJOR），請升級至 v22 以上。" >&2
  exit 1
fi

# 2. 自動偵測官方 Antigravity (.deb) 執行檔與圖示
AGY_BIN="${1:-${ANTIGRAVITY_BIN:-}}"
if [ -z "$AGY_BIN" ]; then
  for cand in "$(command -v antigravity 2>/dev/null || true)" /opt/antigravity/antigravity /opt/Antigravity/antigravity /usr/share/antigravity/antigravity /usr/lib/antigravity/antigravity; do
    if [ -n "$cand" ] && [ -x "$cand" ]; then
      AGY_BIN="$cand"
      break
    fi
  done
fi

if [ -z "$AGY_BIN" ] || [ ! -x "$AGY_BIN" ]; then
  echo "錯誤：找不到官方 Antigravity 執行檔。" >&2
  echo "若安裝於自訂路徑，請執行：ANTIGRAVITY_BIN=/你的/路徑/antigravity ./install.sh" >&2
  exit 1
fi

AGY_REAL="$(readlink -f "$AGY_BIN" 2>/dev/null || echo "$AGY_BIN")"
AGY_HOME="$(dirname "$AGY_REAL")"

# 尋找圖示（優先從系統圖示或官方安裝目錄尋找）
ICON_VAL="antigravity"
for ic in /usr/share/pixmaps/antigravity.png /usr/share/icons/hicolor/256x256/apps/antigravity.png "$AGY_HOME/resources/app/icon.png" "$AGY_HOME/icon.png"; do
  if [ -f "$ic" ]; then
    ICON_VAL="$ic"
    break
  fi
done
if [ -f /usr/share/applications/antigravity.desktop ]; then
  SYS_ICON="$(grep -m1 '^Icon=' /usr/share/applications/antigravity.desktop | cut -d= -f2- || true)"
  [ -n "$SYS_ICON" ] && ICON_VAL="$SYS_ICON"
fi

echo "[1/3] 建立啟動腳本 start-antigravity-zh.sh..."
START_SH="$ROOT/start-antigravity-zh.sh"
cat > "$START_SH" <<EOF
#!/usr/bin/env bash
export ANTIGRAVITY_HOME="$AGY_HOME"
nohup "$AGY_BIN" --remote-debugging-port=9333 --remote-debugging-address=127.0.0.1 "\$@" >/dev/null 2>&1 &
nohup "$NODE_BIN" "$ROOT/inject/loader.js" --port 9333 >/dev/null 2>&1 &
EOF
chmod +x "$START_SH"

# 3. 建立應用程式選單與桌面捷徑 (.desktop)
echo "[2/3] 建立系統選單與桌面捷徑..."
APP_DIR="$HOME/.local/share/applications"
mkdir -p "$APP_DIR"
DESKTOP_CONTENT="[Desktop Entry]
Version=1.0
Type=Application
Name=Antigravity 中文版
Comment=Antigravity Desktop 繁體中文化啟動器
Exec=\"$START_SH\" %U
Icon=$ICON_VAL
Terminal=false
Categories=Development;Utility;
StartupNotify=true
StartupWMClass=Antigravity
"
printf '%s' "$DESKTOP_CONTENT" > "$APP_DIR/antigravity-zh-tw.desktop"
chmod +x "$APP_DIR/antigravity-zh-tw.desktop"

DESKTOP_DIR=""
if command -v xdg-user-dir >/dev/null 2>&1; then
  DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || true)"
fi
[ -z "$DESKTOP_DIR" ] && [ -d "$HOME/Desktop" ] && DESKTOP_DIR="$HOME/Desktop"
[ -z "$DESKTOP_DIR" ] && [ -d "$HOME/桌面" ] && DESKTOP_DIR="$HOME/桌面"

if [ -n "$DESKTOP_DIR" ] && [ -d "$DESKTOP_DIR" ]; then
  DESKTOP_FILE="$DESKTOP_DIR/Antigravity-中文版.desktop"
  printf '%s' "$DESKTOP_CONTENT" > "$DESKTOP_FILE"
  chmod +x "$DESKTOP_FILE"
  if command -v gio >/dev/null 2>&1; then
    gio set "$DESKTOP_FILE" metadata::trusted true 2>/dev/null || true
  fi
fi

# 4. 安裝全域技能 @antigravity-zh-tw
echo "[3/3] 安裝全域技能 @antigravity-zh-tw..."
SKILL_DST="$HOME/.agents/skills/antigravity-zh-tw"
mkdir -p "$SKILL_DST"
"$NODE_BIN" -e "const fs=require('fs');const s=fs.readFileSync(process.argv[1],'utf8').replaceAll('{{PROJECT_ROOT}}',process.argv[2]);fs.writeFileSync(process.argv[3],s);" \
  "$ROOT/.agents/skills/antigravity-zh-tw/SKILL.md" "$ROOT" "$SKILL_DST/SKILL.md"

echo ""
echo "部署完成！"
echo "已於應用程式選單與桌面建立「Antigravity 中文版」。"
echo "若 Antigravity 目前正在執行，請先完全關閉（含系統匣），再點選「Antigravity 中文版」開啟。"
