# 地板大作戰 Floor Battle

純前端靜態網頁版多人即時踩地板問答派對遊戲（靈感源自《Fall Guys》糖豆人），可直接放上 **GitHub Pages** 免費託管，無需自建後端伺服器！

## 核心特色

- **自助多房間系統（Room PIN + 離線 QR Code）**：同一條網址即可選擇「我要做主持人（開新房）」或「我要做參加者（入房玩）」，自動生成 4 位數字房號與可掃描 QR Code，資料按 `/rooms/{roomId}/` 隔離，支援多組同事同時開房互不干擾。
- **零設定單機 AI 模擬測試模式**：未填 Firebase 設定時，可一鍵加入 **20 個 AI 玩家** 直接體驗完整走位、推擠與地板塌陷特效；同瀏覽器另開分頁亦可透過 `BroadcastChannel` 即時連線試玩手機端！
- **內建 DIY 自助出題系統**：
  - 逐題表單輸入與即時編輯
  - 支援直接由 Excel / Google Sheets / Word / 記事本複製貼上批量匯入（附「複製空白格式範本」按鈕）
  - 內建 3 套共 26 題趣味題庫，零準備即時炒熱氣氛
- **432 種紙娃娃公仔（極致輕量同步）**：8 種身體顏色 × 9 種頭飾／眼鏡 × 6 種表情，Firebase 僅傳輸短代碼（如 `"2-4-1"`）及目標地板（`"A"|"B"|"C"|"D"`），所有物理與動畫由主持人瀏覽器 60fps 運算。
- **三階段循環 ＋ 招牌「越高分越大隻 ＋ 多冠軍巨無霸碰撞」**：
  - 階段一：純閱讀時間（5 秒鎖定中央安全線）
  - 階段二：自由衝刺倒數（可無限次反悔／跟風）
  - 階段三：3 塊錯誤地板出現紅色裂紋警告並塌陷，企錯地板的公仔揮手尖叫 `AAAAAH!` 跌落街；答中者跳起歡呼並獲得基礎分＋冷門加成
  - 隨積分平滑放大至 `2.4x` 巨無霸，碰撞半徑與質量同步增強，跑位時把細粒公仔撞飛並觸發鏡頭震動；若多人同分並列第一，全部巨無霸頭戴金皇冠同框逼爆頒獎台！

---

## 一鍵部署到 GitHub Pages

1. 將整個 `floor-battle` 資料夾的檔案推送到 GitHub Repository。
2. 進入 Repository 的 **Settings → Pages → Build and deployment**，選擇 Source 為 `Deploy from a branch`（`main` / root）。
3. 數十秒後即可透過 `https://<你的帳號>.github.io/<repo名稱>/` 分享給所有同事使用。

---

## 啟用跨手機即時連線（Firebase Realtime Database）

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立免費專案，並啟用 **Realtime Database**。
2. 在 **Realtime Database → 規則 (Rules)** 設定房間權限（開發／公司內網派對範例）：
   ```json
   {
     "rules": {
       "rooms": {
         "$roomId": {
           ".read": true,
           ".write": true
         }
       }
     }
   }
   ```
3. 取得 Web App 的 `firebaseConfig`（含 `apiKey` 與 `databaseURL`）：
   - **免改程式碼**：打開遊戲首頁右上角「⚙️ Firebase 設定」，直接貼上即可生效。
   - **全公司預設共用**：直接貼進 [js/config.js](js/config.js) 的 `DEFAULT_FIREBASE_CONFIG` 後推送到 GitHub Pages。
