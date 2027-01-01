# ASL Typing

![GitHub Pages workflow](images/image.png)

以瀏覽器攝影機辨識靜態 ASL 字母手勢，將字母逐字輸入畫面，並可分享辨識文字。此專案已透過 GitHub Actions 部署至 GitHub Pages；上方截圖顯示 Actions 工作流程成功執行的紀錄。

## 功能

- 使用 MediaPipe Hand Landmarker 偵測單手，標示手部關鍵點與辨識區域。
- 使用 ONNX Runtime Web 在瀏覽器以 WASM 執行 `asl_fp32.onnx` 分類模型。
- 對連續影格進行投票穩定辨識；字母維持約 1 秒後輸入，持續維持時每隔約 2 秒可再次輸入。
- 顯示辨識字母、信心值、推論時間與輸入進度。
- 提供相機啟停、前後鏡頭切換、模型輸入鏡像、空格與退格操作。
- 使用裝置 Web Share API 或 Telegram 分享目前文字；可選擇透過 Telegram Bot API 發送。

## 線上體驗

若已啟用 GitHub Pages，網址通常為 `https://<帳號>.github.io/<repository>/`。也可在 repository 的 **Settings → Pages** 查看實際網址。

## 本機執行

將 `asl_fp32.onnx` 放在 `index.html` 同一層，並以 localhost 或 HTTPS 開啟（攝影機與 ES modules 無法以 `file://` 正常使用）。

```bash
python -m http.server 8000
```

瀏覽 <http://localhost:8000>，允許攝影機權限後按開始。首次啟動會載入 ONNX 分類模型及 MediaPipe 手部模型，需要網路連線。

## 操作方式

1. 按相機按鈕並允許瀏覽器使用攝影機。
2. 將一隻手放在畫面內，做出模型支援的靜態字母手勢。
3. 等待辨識穩定並維持手勢約 1 秒，字母便會加入文字；維持同一手勢可重複輸入。
4. 使用 `{ }` 加入空格、退格按鈕刪除最後一個字元。停止按鈕會關閉攝影機。
5. 按分享按鈕使用裝置分享選單；若裝置沒有 Web Share API，會開啟 Telegram 分享網址。

「左右翻轉模型輸入」只影響送進分類模型的裁切影像。鏡頭切換會在前置與後置鏡頭間切換，實際可用性依裝置而定。

## 技術與模型

- HTML、CSS、JavaScript ES modules
- ONNX Runtime Web 1.17.1，WASM 推論
- MediaPipe Tasks Vision 0.10.14，Hand Landmarker
- 分類模型輸入：`[1, 3, 224, 224]` RGB Float32
- 分類輸出標籤：A–Z

## 專案檔案

```text
.
├── index.html       # 操作介面與引擎初始化
├── engine.js        # 相機、手部追蹤、推論及文字操作
├── asl_fp32.onnx    # 字母分類模型
├── image.png        # GitHub Actions 成功執行畫面
└── README.md
```

## 隱私與安全

攝影機影像在瀏覽器中用於手部追蹤及分類推論；頁面程式不會將影像傳到應用程式伺服器。ONNX Runtime 與 MediaPipe 程式資源由 jsDelivr 載入，MediaPipe 手部模型由 Google Storage 載入，因此首次使用需連網。

Telegram Bot token 與 chat ID 若有設定，會存在該瀏覽器的 `localStorage`，並在 Bot 發送時直接交給 Telegram API。由於目前 `index.html` 沒有 token/chat ID 輸入欄位，Bot 發送設定需由整合者另行提供；不要把 Bot token 提交到公開 repository。未設定 Bot 時，分享按鈕使用系統分享或 Telegram 分享頁面。

## 限制

此程式辨識模型所支援的靜態字母手勢，不是完整 ASL 翻譯器。動態字母、手勢間隔、表情、語境與連續句子不在目前辨識範圍內；準確度會受光線、背景、手部角度與模型訓練資料影響。

## License

此 repository 尚未附上授權條款。若要允許他人使用、修改或散佈，請加入適合的 `LICENSE` 檔案。
