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
   （`loader.js` 內建單一實例 PID 鎖與版本檢查，更新後會自動記錄新版本並套用字典。）
3. **若無法連線**：代表本次是從未帶除錯埠的原始捷徑開啟，請提醒使用者完全關閉 Antigravity（含系統匣）後，重新點擊 **`Antigravity-中文版`**（Windows 為 `.lnk`，Linux 為應用程式選單／桌面捷徑）啟動。

## 2. 補翻未翻譯字串（missing.json）
當使用者要求「補翻 missing」：
1. 讀取 `{{PROJECT_ROOT}}\missing.json`。
2. 過濾掉 `dictionary\` 內已有的 key、路徑/檔名/UUID 等雜訊。
3. 將剩餘介面字串翻成繁體中文（專有名詞如 Agent、Swarm、MCP、Skills、Rules、IDE 保留英文或加括號註解），新增或合併至 `{{PROJECT_ROOT}}\dictionary\custom.json`（個人補翻獨立檔，避免與日後 `git pull` 更新衝突；`loader.js` 會自動最後載入並覆蓋預設翻譯）。
4. 將不需要翻譯的品牌名、對話標題或雜訊加入 `custom.json` 的 `"ignore"` 陣列，並將 `{{PROJECT_ROOT}}\missing.json` 清空為 `[]`（按鈕會立刻變為「字典已同步 ✓」）。
5. `loader.js` 會偵測字典變動並自動即時套用，不需重啟。

## 3. 停止／移除
執行以下指令停止載入器（未修改任何官方原檔）：
```powershell
powershell -ExecutionPolicy Bypass -File "{{PROJECT_ROOT}}\uninstall.ps1"
```
