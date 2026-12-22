# Antigravity Desktop 繁體中文化 — 停止並移除腳本（不動官方檔案）
$ErrorActionPreference = 'SilentlyContinue'
$root = $PSScriptRoot

# 1. 由目前執行個體的 session 請求停止，不直接終止 PID。
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Warning '請先關閉 Antigravity（含系統匣）後再移除。無法確認載入器狀態。'
  exit 1
}
node (Join-Path $root 'tools\stop-loader.js')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# 2. 移除桌面與專案捷徑
$desktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Antigravity-中文版.lnk'
Remove-Item -LiteralPath $desktopLnk -Force
Remove-Item -LiteralPath (Join-Path $root 'Antigravity-中文版.lnk') -Force

# 3. 移除全域技能
$skillDir = Join-Path $env:USERPROFILE '.agents\skills\antigravity-zh-tw'
if (Test-Path -LiteralPath $skillDir) { Remove-Item -LiteralPath $skillDir -Recurse -Force }

Write-Host '已處理載入器停止請求並移除捷徑與全域技能。官方 Antigravity 原檔未受任何修改。' -ForegroundColor Yellow
