# 🤟 ASL Typing — Real-Time Sign Language Recognition

![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?logo=javascript&logoColor=black)
![ONNX](https://img.shields.io/badge/ONNX-Runtime-005CED?logo=onnx)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Hand%20Tracking-0097A7)
![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-Workflow-2088FF?logo=githubactions&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Web-4285F4)

## 📖 Project Overview｜專案介紹

ASL Typing 是一套基於人工智慧與電腦視覺的即時美國手語（American Sign Language, ASL）字母辨識系統。透過裝置相機擷取手勢影像，使用 ONNX Runtime Web 在瀏覽器端執行模型推論，將手勢轉換為英文字元，提供另一種人機互動與文字輸入方式。

本專案以網頁為操作介面，不需另外安裝 Python 推論環境或建立專用 AI 推論伺服器，並採用 GitHub Actions Workflow 作為長期自動化維護與部署的方式。

## 🎯 Objectives｜開發目的

- 探索 AI 影像辨識於無障礙溝通與輔助科技的應用。
- 將 ONNX 模型整合至瀏覽器端，實現即時推論。
- 利用信心門檻與時間序列穩定機制，降低瞬間誤判造成的錯誤輸入。
- 建立可跨裝置使用、易於部署及維護的網頁應用程式。

## ✨ Features｜主要功能

### Sign MNIST 網頁版本（index.html）

- 即時相機影像擷取與前後鏡頭切換。
- 28 × 28 灰階影像前處理與預覽。
- 24 種 ASL 靜態字母分類（不含 J、Z）。
- 即時顯示預測字母及模型信心值。
- 可調整信心門檻、連續穩定幀數與灰階反轉設定。
- 支援自動及手動輸入、空格、退格與文字編輯。
- 支援手動載入相容的 ONNX 模型。

### 模組化辨識引擎（engine.js）

- MediaPipe Hand Landmarker 單手關鍵點偵測。
- 自動手部區域裁切與 224 × 224 RGB 影像正規化。
- A–Z 共 26 個模型輸出標籤。
- 多幀投票、信心門檻與持續手勢輸入機制。
- 手部邊界框、關鍵點及模型推論耗時顯示。
- Telegram Bot API 訊息傳送與系統分享備援。
- MediaPipe GPU 初始化失敗時自動切換 CPU。

> 目前 `index.html` 使用獨立的 Sign MNIST 推論程式，尚未匯入 `engine.js`。模組化引擎需要相容的 HTML 介面與模型才能使用。A–Z 標籤不代表已驗證 J、Z 動態手勢辨識能力。

## 🏗️ System Architecture｜系統架構

```mermaid
flowchart TD
    A[Camera Input] --> B{Recognition Pipeline}
    B --> C[Sign MNIST - index.html]
    B --> D[Modular Engine - engine.js]
    C --> E[Center Crop / 28x28 Grayscale]
    D --> F[MediaPipe Hand Landmarker]
    F --> G[Hand ROI / 224x224 RGB]
    E --> H[ONNX Runtime Web / WASM]
    G --> I[ONNX Runtime Web / WASM]
    H --> J[Confidence and Stable Frames]
    I --> K[Confidence and Temporal Voting]
    J --> L[Text Output]
    K --> M[Text Output]
    M --> N[Telegram / Web Share]
```

## 🧠 Model Specifications｜模型規格

| 項目 | Sign MNIST | 模組化引擎 |
| --- | --- | --- |
| 模型檔案 | `sign_mnist.onnx` | `asl_fp32.onnx` |
| 輸入影像 | 28 × 28 Grayscale | 224 × 224 RGB |
| 預設 Tensor | `[1, 1, 28, 28]` | `[1, 3, 224, 224]` |
| 資料型態 | Float32 | Float32 |
| 標籤數量 | 24 | 26 |
| 手部定位 | 畫面中央裁切 | MediaPipe |
| 信心門檻 | 0.70（可調整） | 0.60 |
| 穩定機制 | 預設連續 6 次辨識 | 最近 5 次中至少 3 次同類 |
| 輸入機制 | 自動或手動確認 | 持續 1 秒輸入，之後每 2 秒重複 |
| 推論後端 | WebAssembly | WebAssembly |

Sign MNIST 另嘗試支援 `[1, 784]` 與 `[1, 28, 28, 1]` 輸入格式，實際相容性取決於模型及 ONNX Runtime 版本。兩個模型的輸入尺寸與類別順序不同，不可直接互換。

## 🛠️ Tech Stack｜開發技術

| Technology | Purpose |
| --- | --- |
| HTML5 / CSS3 | 響應式網頁介面 |
| JavaScript | 系統控制、影像處理與推論流程 |
| ONNX Runtime Web | 瀏覽器端 AI 模型推論 |
| WebAssembly (WASM) | 模型運算後端 |
| MediaPipe Tasks Vision 0.10.14 | 手部關鍵點與區域定位 |
| Canvas API | 影像裁切、灰階轉換與視覺化 |
| MediaDevices API | 相機存取 |
| Telegram Bot API | 模組化引擎的訊息傳送 |
| GitHub Actions | 自動化工作流程與部署 |

## 📂 Project Structure｜專案結構

```text
.
├── .github/
│   └── workflows/          # GitHub Actions 工作流程（依實際設定）
├── index.html              # Sign MNIST 網頁與推論邏輯
├── engine.js               # 模組化 ASL 辨識引擎
├── sign_mnist.onnx          # Sign MNIST 模型（需提供）
├── asl_fp32.onnx            # 模組化引擎模型（需提供）
└── README.md
```

## 🚀 Getting Started｜快速開始

### Local Development

1. 下載或 clone 本專案。
2. 將相容的 `sign_mnist.onnx` 放在 `index.html` 同一目錄。
3. 在專案根目錄啟動本機 HTTP Server：

```bash
python -m http.server 8000
```

4. 開啟 <http://localhost:8000>。
5. 等待模型載入完成，按下「開始辨識」並允許相機權限。
6. 將手勢對準畫面中央，開始辨識與文字輸入。

Python 在此僅用於提供本機靜態檔案服務，並非 AI 推論所需的執行環境。

## ⚙️ GitHub Actions Workflow｜自動化部署

本專案採用 GitHub Actions 作為長期自動化運作的方式。對於此類靜態網頁應用，可搭配 GitHub Pages 提供 HTTPS 網頁服務，讓使用者直接透過瀏覽器存取。

以下為建議的 GitHub Pages 部署 Workflow 範例；實際觸發條件、分支及部署方式請依 Repository 現有設定調整。

建立 `.github/workflows/deploy.yml`：

```yaml
name: Deploy ASL Typing

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: github-pages
  cancel-in-progress: false

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: '.'
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

在 Repository 的 **Settings → Pages → Build and deployment → Source** 選擇 **GitHub Actions**。部署完成後，可由 Pages 設定或 Actions 部署結果取得網站網址。一般專案網站網址格式為 `https://<username>.github.io/<repository>/`。

```mermaid
flowchart LR
    A[Push to GitHub] --> B[GitHub Actions]
    B --> C[Package Static Files]
    C --> D[GitHub Pages]
    D --> E[Browser]
    E --> F[Client-side AI Inference]
```

### Long-Term Operation

GitHub Actions 負責事件觸發的自動化任務，而非持續執行 24/7 的 AI 推論程序。若使用 GitHub Pages，部署後的靜態網站不需維持 Workflow 常駐執行；使用者開啟網頁時才在自己的裝置上執行辨識。若另有定期維護需求，可使用 `schedule`（cron）觸發有限時間的工作流程，並注意 GitHub Actions 的執行限制。

## 🔒 Privacy & Security｜隱私與安全

- 相機影像由瀏覽器端處理；目前提供的程式未將相機影像上傳至推論伺服器。
- 初次使用仍需網路連線下載 CDN 套件與模型資源。
- 模組化引擎啟用 Telegram 功能時，輸入文字會傳送至 Telegram API 或分享服務。
- `engine.js` 目前將 Bot Token 與 Chat ID 存於瀏覽器 localStorage，並非安全的伺服器端秘密儲存方式。
- 請勿將真實 Bot Token 提交至公開 Repository，正式公開服務建議改由安全的後端代理傳送訊息。

## ⚠️ Limitations｜目前限制

- Sign MNIST 版本未包含 J、Z 動態手勢。
- 辨識結果可能受到光線、背景、手勢角度與訓練資料分布影響。
- 系統目前以字母辨識為主，並非完整 ASL 語句翻譯系統。
- 尚未提供模型準確率、混淆矩陣、跨裝置延遲或實際部署可用率的測試資料。

## 🗺️ Future Work｜未來開發方向

- [ ] 整合 Sign MNIST 網頁介面與模組化辨識引擎。
- [ ] 加入動態手勢及時間序列辨識。
- [ ] 建立模型準確率、F1-score 與推論延遲測試。
- [ ] 加入文字轉語音（TTS）及智慧文字校正。
- [ ] 改善 Telegram 憑證管理及公開部署安全性。
- [ ] 建立自動化測試與部署健康檢查。

## 📚 References｜參考資源

- [ONNX Runtime Web](https://onnxruntime.ai/docs/tutorials/web/)
- [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js)
- [Sign Language MNIST](https://www.kaggle.com/datasets/datamunge/sign-language-mnist)
- [GitHub Actions](https://docs.github.com/en/actions)
- [GitHub Pages](https://docs.github.com/en/pages)
- [Telegram Bot API](https://core.telegram.org/bots/api)

## 📄 License

本專案尚未指定授權條款。模型、資料集及第三方套件的使用須遵守各自的授權規範。

---

**AI × Computer Vision × Assistive Technology**

Developed to explore more accessible human–computer interaction through real-time sign language recognition.
