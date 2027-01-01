# ASL Typing

以瀏覽器攝影機辨識手部字母手勢，將辨識結果逐字輸入畫面，並可透過系統分享功能或 Telegram 分享文字。辨識在使用者的瀏覽器中執行。

## 功能

- 使用 MediaPipe Hand Landmarker 偵測一隻手，擷取手部區域供分類模型辨識。
- 透過 ONNX Runtime Web 在瀏覽器端執行 `asl_fp32.onnx`。
- 以信心門檻與多影格投票穩定輸出；手勢維持一段時間後輸入字母，持續維持則可重複輸入。
- 提供開始／停止、鏡頭切換、可選鏡像輸入、空格與退格控制。
- 可使用 Web Share API 或 Telegram 分享目前文字；若設定 Telegram Bot，亦可由程式發送訊息。
- Telegram 設定儲存在此瀏覽器的 `localStorage`。

## 專案檔案

```text
.
├── index.html       # 使用者介面與引擎初始化
├── engine.js        # 攝影機、手部追蹤、推論與文字操作
├── asl_fp32.onnx    # ASL 字母分類模型（執行所需）
└── README.md
```

## 執行

請將 `asl_fp32.onnx` 放在 `index.html` 同一層。由於頁面使用 ES modules、攝影機與模型檔案，請透過 localhost 或 HTTPS 開啟，不要直接以 `file://` 開啟。

```bash
python -m http.server 8000
```

接著瀏覽 <http://localhost:8000>，允許攝影機權限並按開始。亦可將這些靜態檔案部署至支援 HTTPS 的靜態網站服務，例如 GitHub Pages。

## 使用方式

1. 按「開始」並允許瀏覽器存取攝影機。
2. 將單手放在鏡頭可見範圍內，做出模型支援的 ASL 字母手勢。
3. 字母辨識穩定並維持約 1 秒後會加入文字；持續維持同一手勢可再次輸入。
4. 使用空格與退格按鈕編輯文字；按停止以關閉攝影機。
5. 按分享按鈕，使用裝置分享選單或 Telegram 分享文字。

鏡像輸入選項會水平翻轉送進分類模型的影像。鏡頭切換按鈕會在前置與後置鏡頭間切換（裝置支援時）。

## 技術

- HTML、CSS、JavaScript ES modules
- MediaPipe Tasks Vision 0.10.14 Hand Landmarker
- ONNX Runtime Web 1.17.1（WASM 推論）
- 模型輸入：`[1, 3, 224, 224]` RGB Float32；輸出類別對應 A–Z

## 隱私與需求

攝影機畫面用於本機瀏覽器中的手部追蹤與推論，不會由此頁面上傳至應用程式伺服器。MediaPipe 程式與手部模型從 Google CDN 載入，ONNX Runtime 從 jsDelivr 載入。分享或啟用 Telegram 發送時，文字會送往所選分享服務或 Telegram。

Telegram Bot token 與 chat ID 欄位只有在頁面提供對應設定介面時才能設定；目前 `index.html` 未包含該設定介面。若自行整合 Bot 發送，請勿將 token 提交到公開 repository。瀏覽器攝影機通常需要 HTTPS 或 localhost。

## 限制

此專案使用的分類模型辨識靜態字母手勢，不代表完整 ASL 翻譯系統。動態手勢、表情、語境與連續語句不在目前辨識範圍內；實際效果會受光線、背景、手部位置與模型訓練資料影響。

## License

尚未指定授權條款。若要允許他人使用、修改或散佈，請在 repository 加入適當的 LICENSE 檔案。
