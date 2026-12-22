# Antigravity Desktop 多語介面（開發分支）

**測試版：EN / 繁體中文（zh-TW）/ 简体中文（zh-CN）**

這是獨立社群方案，非 Google 官方語言包。原有繁中穩定版請使用 [main 分支](https://github.com/luo88ghb/Antigravity-zh-tw/tree/main)。本分支採用本機 CDP 注入 UI 翻譯，不改寫官方安裝檔案；僅針對 Desktop，尚未確認 IDE 專屬面板或所有未來版本。簡體中文譯文是由既有繁中字典產生並調整術語的初版，歡迎提供回饋。

## 前置條件與安全

- 已安裝官方 Antigravity Desktop（Windows 10/11 或 Ubuntu .deb）。
- Node.js 22 或更新版本（使用內建 WebSocket）；執行時沒有額外 npm／OpenCC 依賴。
- 先關閉 Antigravity 與舊版翻譯載入器（含系統匣）。兩分支沿用相同的捷徑及本機除錯埠，不可同時啟動；原繁中版使用者不需要換版本。
- 請先閱讀安裝腳本。CDP 只供本機使用，切勿將除錯埠對外公開。不要上傳本機日誌、個人字典或待補翻清單。

## 下載本分支

```sh
git clone --branch feature/multilingual-ui --single-branch https://github.com/luo88ghb/Antigravity-zh-tw.git
cd Antigravity-zh-tw
```

### Windows （PowerShell）

```powershell
.\install.ps1
```

完成後從桌面開啟「Antigravity-中文版」捷徑。若 PowerShell 阻止腳本，請先確認本機執行政策及腳本來源，不建議為本專案停用系統安全防護。

### Ubuntu （終端機）

```bash
chmod +x install.sh uninstall.sh
./install.sh
```

完成後從應用程式選單開啟「Antigravity 中文版」。自訂安裝路徑可用 `ANTIGRAVITY_BIN=/path/to/antigravity ./install.sh`。

## 語言切換與補翻

- 浮動按鈕：直接點選 **EN / 繁中 / 简中**。Ctrl+Alt+L 可循環切換；拖曳可移動按鈕，右鍵重設位置。重新開啟時恢復上次選擇；尚未選過的人預設繁中，舊版英文設定仍會保留。
- 翻譯一律以原始英文為索引，切換時還原原始文字再套用所選字典。指令、程式碼、輸入草稿與辨識到的對話內容不應被重新翻譯。
- 按「補翻 UI / 补译 UI」後，對應語言寫入 `missing.zh-TW.json` 或 `missing.zh-CN.json`，並準備補翻指令。既有草稿不會被覆蓋。補翻結果只寫入 `dictionary/<locale>/custom.json`。
- 既有個人 `dictionary/custom.json` 僅套用繁中；保留本機，不會套用到簡中。各語言新字典也不互相覆蓋。

## 結構

```
dictionary/
  zh-TW/         # 原本繁中詞條
  zh-CN/         # 簡中字典
inject/
  locales.js     # 字典分離、熱更新偵測
  loader.js      # CDP 載入、分語言補翻資料
  translator.js  # 語言切換與 UI 翻譯
tools/
  build-zh-cn.py # 維護者的字典產生工具，非執行期依賴
tests/
  locales.test.js
  ui_smoke.py
```

## 維護者測試

`node --test tests/locales.test.js` 驗證英文鍵、捕獲組、個人字典隔離和常用詞。
`python tests/ui_smoke.py` 使用 Python Playwright 及本機 Chromium（可用 `AGY_TEST_CHROMIUM` 指定路徑），透過獨立 HTML 樣板及實際 CDP loader 驗證語言切換，不會啟動或操作真實 Antigravity。Windows／Ubuntu 正式 Desktop 環境仍需實機驗收。

維護新詞條時可在獨立 Python 環境安裝 `opencc==1.4.2`，執行 `python tools/build-zh-cn.py` 產生簡中初稿；人工修訂詞彙應先寫入工具的轉換規則以避免覆蓋。使用者不需安裝 OpenCC。

## 移除與回報

先關閉程式與載入器，再以原分支提供的 `uninstall.ps1` 或 `./uninstall.sh` 移除捷徑和技能。官方 Antigravity 安裝檔案不受修改。若要回到原本繁中版，重新使用 main 分支的安裝腳本。

回報時請註明作業系統、Antigravity 版本、預期語言及未翻譯介面標籤；不要貼出帳號、權杖、私密對話或整份執行日誌。

## 補翻同步狀態（2026-12-22 修正）

- 「待檢查 N」是本視窗真正 UI 控制項的候選數量，不等於已儲存數。
- 「已儲存 M」是所有已連線視窗合併、去重、寫入後重新讀取確認的有效筆數（對應 `missing.<locale>.json`）；不再把舊清單當作即時資料。
- 「載入器離線」或「待同步」代表無有效心跳／確認，不得把本機舊檔解讀為 0 筆。按補翻會重新掃描並驗證寫入；成功後才準備指令，且不覆蓋已有草稿。沒有詞條則不送出指令。
- 新版用只限本機的 OS 級 IPC 鎖（受限環境採原子檔案心跳租約備援）判斷是否已有載入器，不再按 PID 數字判斷或終止程序。執行狀態在 `loader.status.json`，需確認 heartbeat 最新。舊詞條會先保留於本機 legacy-backup 檔，不上傳。
- 更新後請保存正在進行的工作，再完整關閉並從中文版捷徑重開 Antigravity；新版載入器不強制重整既有舊版 UI。
- 安裝需 Node.js 22+；不增加對外網路服務或第三方執行期依賴。
