#!/usr/bin/env bash
# Antigravity Desktop 繁體中文化 — Linux 停止並移除腳本（不動官方檔案）
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$ROOT/loader.pid" ]; then
  PID="$(tr -d '[:space:]' < "$ROOT/loader.pid" || true)"
  if [[ "$PID" =~ ^[0-9]+$ ]]; then
    kill "$PID" 2>/dev/null || true
  fi
  rm -f "$ROOT/loader.pid"
fi

rm -f "$ROOT/start-antigravity-zh.sh"
rm -f "$HOME/.local/share/applications/antigravity-zh-tw.desktop"
rm -f "$HOME/Desktop/Antigravity-中文版.desktop" "$HOME/桌面/Antigravity-中文版.desktop" 2>/dev/null || true
rm -rf "$HOME/.agents/skills/antigravity-zh-tw"

echo "已停止載入器並移除捷徑與全域技能。官方 Antigravity 原檔未受任何修改。"
