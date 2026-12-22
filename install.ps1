# Antigravity Desktop 繁體中文化 — 跨電腦一鍵部署腳本
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$appExe = Join-Path $env:LOCALAPPDATA 'Programs\Antigravity\Antigravity.exe'

Write-Host '=== Antigravity Desktop 繁體中文化部署 ===' -ForegroundColor Cyan

if (-not (Test-Path -LiteralPath $appExe)) {
  Write-Warning "找不到官方 Antigravity Desktop：$appExe"
  Write-Warning '請先安裝官方 Antigravity Desktop 後再執行此腳本。'
  exit 1
}

# 檢查 Node.js
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Warning '找不到 Node.js，請先安裝 Node.js (v22 以上) 後再執行。'
  exit 1
}

$nodeMajor = [int](node -p "process.versions.node.split('.')[0]")
if ($nodeMajor -lt 22) { throw 'Node.js 22+ required for built-in WebSocket.' }

# 1. 從本機官方程式無損抽出多尺寸圖示
$icoPath = Join-Path $root 'antigravity.ico'
$extractJs = Join-Path $root 'tools\extract-pe-icon.js'
Write-Host '[1/4] 提取官方高解析度圖示...'
node $extractJs $appExe $icoPath

# 2. 編譯原生啟動器（無黑窗）
$exeOut = Join-Path $root 'Antigravity-中文版.exe'
$csSrc = Join-Path $root 'launcher\Launcher.cs'
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'

if (Test-Path -LiteralPath $csc) {
  Write-Host '[2/4] 編譯原生中文版啟動器...'
  & $csc /nologo /target:winexe /optimize+ "/win32icon:$icoPath" "/out:$exeOut" $csSrc
  if ($LASTEXITCODE -ne 0) { throw 'C# 啟動器編譯失敗' }
  $targetPath = $exeOut
  $targetArgs = ''
  $winStyle = 1
  $iconLoc = "$exeOut,0"
} else {
  Write-Warning '找不到 csc.exe，改用 PowerShell 背景啟動模式。'
  $targetPath = 'powershell.exe'
  $targetArgs = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -Command `"Start-Process '$appExe' -WorkingDirectory '$(Split-Path $appExe)' -ArgumentList '--remote-debugging-port=9333','--remote-debugging-address=127.0.0.1'; Start-Process -WindowStyle Hidden node -ArgumentList '```"$root\inject\loader.js```" --port 9333'`""
  $winStyle = 7
  $iconLoc = "$appExe,0"
}

# 3. 建立專案內與桌面捷徑
Write-Host '[3/4] 建立捷徑...'
$shell = New-Object -ComObject WScript.Shell
$desktopDir = [Environment]::GetFolderPath('Desktop')
foreach ($lnkDir in @($root, $desktopDir)) {
  $lnkPath = Join-Path $lnkDir 'Antigravity-中文版.lnk'
  $sc = $shell.CreateShortcut($lnkPath)
  $sc.TargetPath = $targetPath
  $sc.Arguments = $targetArgs
  $sc.WorkingDirectory = $root
  $sc.WindowStyle = $winStyle
  $sc.IconLocation = $iconLoc
  $sc.Save()
}

# 4. 安裝全域技能 @antigravity-zh-tw（動態寫入本機實際路徑）
Write-Host '[4/4] 安裝全域技能 @antigravity-zh-tw...'
$skillDstDir = Join-Path $env:USERPROFILE '.agents\skills\antigravity-zh-tw'
New-Item -ItemType Directory -Force -Path $skillDstDir | Out-Null
$skillTemplate = Get-Content -LiteralPath (Join-Path $root '.agents\skills\antigravity-zh-tw\SKILL.md') -Raw -Encoding UTF8
$skillContent = $skillTemplate.Replace('{{PROJECT_ROOT}}', $root)
[System.IO.File]::WriteAllText((Join-Path $skillDstDir 'SKILL.md'), $skillContent, [System.Text.UTF8Encoding]::new($false))

Write-Host ''
Write-Host '部署完成！' -ForegroundColor Green
Write-Host "桌面與專案目錄已建立「Antigravity-中文版.lnk」。"
Write-Host '若 Antigravity 目前正在執行，請先完全關閉（含系統匣），再雙擊「Antigravity-中文版.lnk」開啟。'
