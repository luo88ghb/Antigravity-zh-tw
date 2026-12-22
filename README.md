# Antigravity-zh-tw｜Antigravity Desktop 繁體中文化與即時切換方案

一套**不修改官方任何安裝檔案（不動 `app.asar`、不破壞數位簽章）**的 Antigravity Desktop 繁體中文化方案。透過執行期本機 CDP（Chrome DevTools Protocol）注入翻譯腳本，達成**即時英／中切換**、**官方版本更新後自動延續中文化**、以及**可確認的 UI 詞條收集與一鍵補翻**。

---

## 核心特色

1. **零侵入、不破壞官方檔案**：不拆解或覆蓋 `resources/app.asar`，完全保留官方更新器與數位簽章完整性。
2. **官方更新免重設（自動自癒）**：
   - 字典採用「文字比對 + 正規表示式」，不依賴易變動的 DOM 結構。
   - 每次啟動時自動讀取官方 `version` 檔；若偵測到版本升級，直接自動套用既有字典並將新版新增的英文詞條寫入 `missing.json`。
3. **即時英／中切換（免重啟）**：
   - 右上角標題列提供小巧浮動按鈕（`中 → EN` / `EN → 中`）與 `補翻 missing (N)` 按鈕，**可按住左鍵自由拖曳位置**並記住座標（右鍵重設預設位置）。
   - 支援全域快捷鍵 **`Ctrl + Alt + L`** 瞬間切換。
   - 翻譯時以 `WeakMap` 保留原始英文，切回英文時原封不動還原。
4. **專有名詞與指令友善**：
   - `Agent`、`Swarm`、`MCP`、`Skills`、`Rules`、`IDE` 與模型名稱保留英文。
   - 指令與工具提示採用「`英文名稱（中文說明）`」格式，方便對照官方文件。
5. **跨電腦一鍵部署**：內建 `install.ps1`，自動抽出官方高解析度多尺寸圖示（16×16 ~ 256×256）、編譯無黑窗原生啟動器 `.exe`、建立桌面捷徑與全域技能 `@antigravity-zh-tw`。

---

## 系統架構

```text
Antigravity-zh-tw/
├── README.md                     # 本技術文件與部署指南
├── install.ps1                   # 跨電腦一鍵部署腳本
├── uninstall.ps1                 # 一鍵停止並移除捷徑與全域技能
├── dictionary/                   # 翻譯字典（自動合併目錄下所有 .json）
│   ├── desktop.json              # 核心介面、側邊欄、快捷鍵、指令
│   ├── extra-long.json           # 設定頁長說明、Skills 與外掛說明
│   ├── extra-2.json              # 瀏覽器工具列、步驟進度、配額提示
│   └── extra-3.json              # 權限對話框、市集詳細說明、操作提示
├── inject/
│   ├── loader.js                 # 常駐背景載入器（CDP 注入、熱重載、本機 IPC 單一實例鎖）
│   └── translator.js             # 瀏覽器端翻譯引擎（MutationObserver、切換、拖曳按鈕）
├── launcher/
│   └── Launcher.cs               # 原生啟動器原始碼（/target:winexe 無黑窗）
├── tools/
│   ├── extract-pe-icon.js        # 從官方 .exe 無損提取多尺寸 RT_GROUP_ICON
│   └── list-targets.js           # 診斷本機除錯埠 127.0.0.1:9333 連線目標
└── .agents/skills/antigravity-zh-tw/
    └── SKILL.md                  # Agent 技能範本（供 @antigravity-zh-tw 使用）
```

### 運作原理

1. **啟動階段**：執行 `Antigravity-中文版.exe`（由 `Launcher.cs` 編譯），同時做兩件事：
   - 以正確安裝目錄啟動官方 `Antigravity.exe`，並帶入僅限本機的除錯參數：`--remote-debugging-port=9333 --remote-debugging-address=127.0.0.1`。
   - 以隱藏無黑窗模式啟動 `node inject/loader.js --port 9333`（使用本機 IPC 單一實例鎖，PID 只供參考）。
2. **注入階段**：`loader.js` 連線至 `127.0.0.1:9333`，透過 CDP 註冊 `Page.addScriptToEvaluateOnNewDocument` 與執行 `Runtime.evaluate`，將合併後的字典與 `translator.js` 注入 UI 分頁。
3. **執行期與熱更新**：`translator.js` 透過 `MutationObserver` 即時翻譯動態渲染的 React/Shadow DOM 元素；`loader.js` 每 2 秒檢查字典與腳本修改時間，有變動即自動熱套用，並每約 8 秒（或按下補翻時）驗證並儲存目前的 UI 候選至 `missing.json`。
4. **自動退出**：當關閉 Antigravity 使除錯埠關閉後，`loader.js` 會自動結束，不佔用系統資源。

---

## 在新電腦部署步驟

### 環境需求
- **Windows 10 / 11** 或 **Linux (Ubuntu .deb)**
- 已安裝官方 **Antigravity Desktop**
- **Node.js**（需 v22 以上，專案零外部 npm 依賴，純使用內建模組）

### Windows 一鍵安裝
1. 從 GitHub `git clone` 或從 Google Drive 下載並解壓縮 `Antigravity-zh-tw` 資料夾至固定位置（例如 `D:\Tools\Antigravity-zh-tw`）。
2. 在該資料夾對 `install.ps1` 按右鍵選擇「**使用 PowerShell 執行**」，或於 PowerShell 執行：
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install.ps1
   ```
3. 腳本會自動完成：
   - 從本機官方 `Antigravity.exe` 提取 7 層高解析度圖示
   - 編譯無黑窗原生啟動器 `Antigravity-中文版.exe`
   - 在**桌面**與**專案目錄**建立 `Antigravity-中文版.lnk`
   - 安裝全域技能至 `%USERPROFILE%\.agents\skills\antigravity-zh-tw\SKILL.md`
4. 若 Antigravity 目前正在執行，請**先完全關閉（含右下角系統匣）**，再雙擊桌面上的 **`Antigravity-中文版.lnk`** 開啟即可。

### Linux (Ubuntu .deb) 一鍵安裝
1. 下載專案：
   ```bash
   git clone https://github.com/luo88ghb/Antigravity-zh-tw.git
   cd Antigravity-zh-tw
   ```
2. 賦予執行權限並執行安裝腳本：
   ```bash
   chmod +x install.sh uninstall.sh
   ./install.sh
   ```
   （若你的 Antigravity 安裝在自訂路徑，可改執行 `ANTIGRAVITY_BIN=/自訂路徑/antigravity ./install.sh`）
3. 腳本會自動偵測官方 `.deb` 安裝位置與圖示，生成 `start-antigravity-zh.sh`，並在**應用程式選單**與**桌面**建立 **`Antigravity 中文版`**（`.desktop` 捷徑），同時安裝全域技能至 `~/.agents/skills/antigravity-zh-tw/SKILL.md`。
4. 完全關閉原本的 Antigravity 後，從應用程式選單或桌面點選「**Antigravity 中文版**」開啟即可。
5. 若需停止並移除（不動官方檔案），執行 `./uninstall.sh`。

---

## 日常使用與維護

- **切換語言**：點擊右上角 `中 → EN` / `EN → 中` 按鈕，或按 **`Ctrl + Alt + L`**。
- **移動按鈕**：左鍵按住按鈕列拖曳至任何位置；在按鈕列上按右鍵可重設回預設位置。
- **補翻新版或新 Skill 字串**：
  1. 點擊「待檢查／已儲存」按鈕，重新掃描並驗證 `missing.json`；只有確認成功且有候選才準備「`補翻 missing`」指令，不覆蓋草稿。
  2. 送出給 AI Agent（或直接呼叫 `@antigravity-zh-tw`），Agent 會自動翻譯並寫入獨立的 `dictionary/custom.json`（已納入 `.gitignore`，不會與日後 `git pull` 更新衝突），`loader.js` 將在數秒內自動套用。
- **自行編輯字典**：建議新增或修改 `dictionary/custom.json`（載入器會最後載入它，可覆蓋預設翻譯）。
- **停止／完整移除**：執行 `powershell -ExecutionPolicy Bypass -File .\uninstall.ps1` 即可移除捷徑與技能，官方原版毫髮無傷。

---

## 常見問題（FAQ）

**Q：點了「Antigravity-中文版.lnk」卻還是英文？**  
A：請確認開啟前已將原本「未帶除錯參數」的 Antigravity 完全關閉（包含右下角系統匣圖示），因為 Electron 的單一實例機制會將新視窗轉交給舊程序處理。

**Q：官方更新後需要重新安裝嗎？**  
A：不需要。更新完成後只要繼續使用 `Antigravity-中文版.lnk` 開啟，載入器會自動記錄新版本號並延續中文化。

**Q：如何確認載入器是否正常運作？**  
A：可檢視專案目錄內的 `loader.log`，或執行 `node tools/list-targets.js` 確認 `127.0.0.1:9333` 連線狀態。

## 補翻同步狀態（2026-12-22 修正）

- 「待檢查 N」是本視窗真正 UI 控制項的候選數量，不等於已儲存數。
- 「已儲存 M」是所有已連線視窗合併、去重、寫入後重新讀取確認的有效筆數（對應 `missing.json`）；不再把舊清單當作即時資料。
- 「載入器離線」或「待同步」代表無有效心跳／確認，不得把本機舊檔解讀為 0 筆。按補翻會重新掃描並驗證寫入；成功後才準備指令，且不覆蓋已有草稿。沒有詞條則不送出指令。
- 新版用只限本機的 OS 級 IPC 鎖（受限環境採原子檔案心跳租約備援）判斷是否已有載入器，不再按 PID 數字判斷或終止程序。執行狀態在 `loader.status.json`，需確認 heartbeat 最新。舊詞條會先保留於本機 legacy-backup 檔，不上傳。
- 更新後請保存正在進行的工作，再完整關閉並從中文版捷徑重開 Antigravity；新版載入器不強制重整既有舊版 UI。
- 安裝需 Node.js 22+；不增加對外網路服務或第三方執行期依賴。
