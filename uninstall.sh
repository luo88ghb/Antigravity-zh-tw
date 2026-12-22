#!/usr/bin/env bash
# Antigravity Desktop 繁體中文化 — Linux 停止並移除腳本（不動官方檔案）
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# 只向新版載入器的 session 發送停止請求，避免 PID 重用誤殺。
if ! command -v node >/dev/null 2>&1; then
  echo "請先關閉 Antigravity（含系統匣），目前無法確認載入器狀態。" >&2
  exit 1
fi
node "$ROOT/tools/stop-loader.js"

rm -f "$ROOT/start-antigravity-zh.sh"
rm -f "$HOME/.local/share/applications/antigravity-zh-tw.desktop"
rm -f "$HOME/Desktop/Antigravity-中文版.desktop" "$HOME/桌面/Antigravity-中文版.desktop" 2>/dev/null || true
rm -rf "$HOME/.agents/skills/antigravity-zh-tw"

echo "已處理載入器停止請求並移除捷徑與全域技能。官方 Antigravity 原檔未受任何修改。"
