---
name: antigravity-zh-tw
description: Antigravity Desktop EN／繁中／簡中載入器：啟動／恢復中文介面、依語言補翻未翻譯介面字串，或停止中文化。當使用者輸入 @antigravity-zh-tw、要求開啟中文介面、更新後中文失效，或要求「補翻 missing」時使用。
---

# Antigravity Desktop 繁體中文化技能

專案位置：`{{PROJECT_ROOT}}`

## 1. 啟動／恢復中文介面
當使用者呼叫 `@antigravity-zh-tw` 或反映重開／更新後中文未啟動時：
1. 先用 `run_command`（`BypassSandbox: true`）測試本機除錯埠 `127.0.0.1:9333` 是否已開啟：
   ```powershell
   node "{{PROJECT_ROOT}}\tools\list-targets.js"
   ```
2. **若連線成功**：代表 Antigravity 已帶除錯埠執行，直接以獨立隱藏背景程序啟動載入器即可（不會因對話伺服器重啟而中斷）：
   - Windows（PowerShell，`BypassSandbox: true`）：
     ```powershell
     Start-Process -WindowStyle Hidden -FilePath "node" -ArgumentList '"{{PROJECT_ROOT}}\inject\loader.js" --port 9333'
     ```
   - Linux（bash，`BypassSandbox: true`）：
     ```bash
     nohup node "{{PROJECT_ROOT}}/inject/loader.js" --port 9333 >/dev/null 2>&1 &
     ```
   （`loader.js` 內建單一實例 PID 鎖與版本檢查，更新後會自動記錄新版本並套用字典。）
3. **若無法連線**：代表本次是從未帶除錯埠的原始捷徑開啟，請提醒使用者完全關閉 Antigravity（含系統匣）後，重新點擊 **`Antigravity-中文版`**（Windows 為 `.lnk`，Linux 為應用程式選單／桌面捷徑）啟動。

## 2. 補翻未翻譯介面字串
當使用者要求「補翻 missing zh-TW」或「补译 missing zh-CN」：
1. 先確認要求的語言，僅接受 `zh-TW` 或 `zh-CN`。若未指定，詢問，不可同時寫入兩套字典。
2. 唯讀查看專案根目錄的 `missing.<locale>.json`，檢查是否為介面字串。略過對話內容、帳戶、檔名、路徑、UUID、命令與其他私人資訊。
3. 僅將對應語言的譯文新增或合併至 `dictionary/<locale>/custom.json`，保留英文鍵、指令名稱、正規表示式。不得改寫另一語言或官方程式。
4. 不需上傳 missing 或 custom；它們是本機資料。載入器偵測字典變動後，重新套用對應字典。
5. 使用者有正在編輯的對話時，不可覆蓋草稿。

## 3. 停止／移除
執行以下指令停止載入器（未修改任何官方原檔）：
```powershell
powershell -ExecutionPolicy Bypass -File "{{PROJECT_ROOT}}\uninstall.ps1"
```
