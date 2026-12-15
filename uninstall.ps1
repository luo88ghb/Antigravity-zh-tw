# Antigravity Desktop 繁體中文化 — 停止並移除腳本（不動官方檔案）
$ErrorActionPreference = 'SilentlyContinue'
$root = $PSScriptRoot

# 1. 停止背景載入器
$pidFile = Join-Path $root 'loader.pid'
if (Test-Path -LiteralPath $pidFile) {
  $p = (Get-Content -LiteralPath $pidFile -Raw).Trim()
  if ($p -match '^\d+$') { Stop-Process -Id ([int]$p) -Force }
  Remove-Item -LiteralPath $pidFile -Force
}

# 2. 移除桌面與專案捷徑
$desktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Antigravity-中文版.lnk'
Remove-Item -LiteralPath $desktopLnk -Force
Remove-Item -LiteralPath (Join-Path $root 'Antigravity-中文版.lnk') -Force

# 3. 移除全域技能
$skillDir = Join-Path $env:USERPROFILE '.agents\skills\antigravity-zh-tw'
if (Test-Path -LiteralPath $skillDir) { Remove-Item -LiteralPath $skillDir -Recurse -Force }

Write-Host '已停止載入器並移除捷徑與全域技能。官方 Antigravity 原檔未受任何修改。' -ForegroundColor Yellow
