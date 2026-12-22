---
name: antigravity-zh-tw
description: Antigravity Desktop 繁體中文化載入器：啟動／恢復中文介面、補翻 missing.json 未翻譯字串，或停止中文化。當使用者輸入 @antigravity-zh-tw、要求開啟中文介面、更新後中文失效，或要求「補翻 missing」時使用。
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
   （新版使用 OS 級 IPC 鎖；既有舊 PID 不代表在線。更新後若畫面仍為舊版，先保存工作並完整重開，不強制重新整理。）
3. **若無法連線**：代表本次是從未帶除錯埠的原始捷徑開啟，請提醒使用者完全關閉 Antigravity（含系統匣）後，重新點擊 **`Antigravity-中文版`**（Windows 為 `.lnk`，Linux 為應用程式選單／桌面捷徑）啟動。

## 同步驗證（讀取待補翻資料之前）
- 核對本機專案位置與 `loader.status.json`，只接受最新 heartbeat（15 秒內）、state=online 且對應 results 語言的 ok=true / savedAt 已確認狀態。缺檔、過期、不同步或掃描失敗，請顯示「載入器離線／未確認」，不要說 0 筆待翻。
- 如使用者看到待檢查數字與儲存數不一致，先說明前者是目前視窗候選，後者是所有在線視窗驗證寫入的數量。請點補翻重新掃描，待成功才讀取目前對應 missing 檔。
- 不可依 loader.pid 數字強殺任何程序。停止時使用 `node tools/stop-loader.js` 的本機 session 停止請求；不得讀取或上傳對話內容、整份日誌或私人詞條。

## 2. 補翻未翻譯字串（missing.json）
當使用者要求「補翻 missing」：
1. 讀取 `{{PROJECT_ROOT}}\missing.json`。
2. 過濾掉 `dictionary\` 內已有的 key、路徑/檔名/UUID 等雜訊。
3. 將剩餘介面字串翻成繁體中文（專有名詞如 Agent、Swarm、MCP、Skills、Rules、IDE 保留英文或加括號註解），新增或合併至 `{{PROJECT_ROOT}}\dictionary\custom.json`（個人補翻獨立檔，避免與日後 `git pull` 更新衝突；`loader.js` 會自動最後載入並覆蓋預設翻譯）。
4. 將不需要翻譯的品牌名、對話標題或雜訊加入 `custom.json` 的 `"ignore"` 陣列，不手動清空 missing.json；待下一次載入器重新掃描並驗證存檔，自然更新數字。
5. `loader.js` 會偵測字典變動並自動即時套用，不需重啟。

## 3. 停止／移除
執行以下指令停止載入器（未修改任何官方原檔）：
```powershell
powershell -ExecutionPolicy Bypass -File "{{PROJECT_ROOT}}\uninstall.ps1"
```
