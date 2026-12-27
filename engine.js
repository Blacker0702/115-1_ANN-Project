import { HandLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

const LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DEFAULT_MODEL_URL = new URL("./asl_fp32.onnx", import.meta.url).href;
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const WASM_DIR = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const SIZE = 224;
const PAD = 1.3;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const CONF = 0.6;
const HOLD = 1.0;
const REPEAT = 2.0;
const WIN = 5;
const NEED = 3;

export function initEngine(options = {}) {
  const modelUrl = options.modelUrl || DEFAULT_MODEL_URL;
  const storageKey = options.storageKey || "tg";
  const ids = {
    view: "view",
    prog: "prog",
    status: "status",
    txt: "txt",
    start: "start",
    bStop: "bStop",
    bSpace: "bSpace",
    bBack: "bBack",
    bClear: "bClear",
    bSend: "bSend",
    bFlip: "bFlip",
    mir: "mir",
    tok: "tok",
    chat: "chat",
    bSave: "bSave",
    ...(options.ids || {})
  };

  const $ = id => document.getElementById(id);
  const view = $(ids.view);
  if (!view) throw new Error(`找不到 canvas 元素 #${ids.view}`);

  const vctx = view.getContext("2d");
  const video = document.createElement("video");
  video.playsInline = true;
  video.muted = true;

  const crop = document.createElement("canvas");
  crop.width = crop.height = SIZE;
  const cctx = crop.getContext("2d", { willReadFrequently: true });

  let session = null;
  let landmarker = null;
  let stream = null;
  let facing = "environment";
  let running = false;
  let busy = false;
  let progress = 0;
  let last = { letter: null, conf: 0, ms: 0 };
  let curBox = null;
  let curPts = null;
  const hist = [];
  const typer = { text: "", cand: null, t0: 0, tc: 0, locked: false };

  function setStatus(msg, err = false) {
    const s = $(ids.status);
    if (!s) return;
    s.textContent = msg;
    s.className = err ? "err" : "";
  }

  function render() {
    const el = $(ids.txt);
    if (el) el.textContent = typer.text + "▏";
  }

  function setProgress(val) {
    const el = $(ids.prog);
    if (el) el.style.width = `${Math.min(Math.max(val, 0), 1) * 100}%`;
  }

  function setBtns() {
    const startBtn = $(ids.start);
    const stopBtn = $(ids.bStop);
    if (startBtn) {
      startBtn.hidden = running;
      startBtn.disabled = false;
    }
    if (stopBtn) stopBtn.hidden = !running;
  }

  async function makeLandmarker() {
    const fs = await FilesetResolver.forVisionTasks(WASM_DIR);
    const mk = delegate => HandLandmarker.createFromOptions(fs, {
      baseOptions: { modelAssetPath: HAND_MODEL, delegate },
      runningMode: "VIDEO",
      numHands: 1
    });
    try {
      return await mk("GPU");
    } catch {
      return await mk("CPU");
    }
  }

  async function loadModels() {
    if (typeof ort === "undefined") {
      throw new Error("onnxruntime-web 未載入");
    }
    ort.env.wasm.numThreads = 1;
    [session, landmarker] = await Promise.all([
      ort.InferenceSession.create(modelUrl, { executionProviders: ["wasm"] }),
      makeLandmarker()
    ]);
  }

  function releaseCam() {
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
  }

  async function openCam() {
    releaseCam();
    const other = facing === "user" ? "environment" : "user";
    const tries = [
      [facing, { video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }],
      [facing, { video: { facingMode: { ideal: facing } }, audio: false }],
      [other, { video: { facingMode: { ideal: other } }, audio: false }],
      [facing, { video: true, audio: false }]
    ];
    let err;
    for (const [f, c] of tries) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(c);
        facing = f;
        break;
      } catch (e) {
        err = e;
        await new Promise(r => setTimeout(r, 300));
      }
    }
    if (!stream) throw err || new Error("無法開啟相機");
    video.srcObject = stream;
    await video.play();
    view.width = video.videoWidth || view.width;
    view.height = video.videoHeight || view.height;
  }

  function stopCam() {
    running = false;
    releaseCam();
    vctx.clearRect(0, 0, view.width, view.height);
    hist.length = 0;
    curBox = null;
    curPts = null;
    last = { letter: null, conf: 0, ms: 0 };
    typer.cand = null;
    typer.locked = false;
    progress = 0;
    setProgress(0);
    setBtns();
    setStatus("相機已關閉。按「開始」可重新開啟。");
  }

  function handBox(lm, w, h) {
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const p of lm) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
    const cx = (x0 + x1) / 2 * w;
    const cy = (y0 + y1) / 2 * h;
    const side = Math.max((x1 - x0) * w, (y1 - y0) * h) * PAD;
    return { x: cx - side / 2, y: cy - side / 2, side };
  }

  function softmax(a) {
    const m = Math.max(...a);
    const e = a.map(v => Math.exp(v - m));
    const s = e.reduce((x, y) => x + y, 0);
    return e.map(v => v / s);
  }

  function pushHist(v) {
    hist.push(v);
    if (hist.length > WIN) hist.shift();
  }

  function stableLetter() {
    const cnt = {};
    for (const v of hist) cnt[v] = (cnt[v] || 0) + 1;
    const keys = Object.keys(cnt);
    if (!keys.length) return null;
    const top = +keys.reduce((a, b) => (cnt[a] >= cnt[b] ? a : b));
    return top >= 0 && cnt[top] >= NEED ? (LABELS[top] || null) : null;
  }

  function typerUpdate(letter, now) {
    const t = typer;
    if (!letter) {
      t.cand = null;
      t.locked = false;
      progress = 0;
      return;
    }
    if (letter !== t.cand) {
      t.cand = letter;
      t.t0 = now;
      t.locked = false;
      progress = 0;
      return;
    }
    if (t.locked) {
      progress = 1;
      if (now - t.tc >= REPEAT) {
        t.text += letter;
        t.tc = now;
        render();
      }
      return;
    }
    progress = (now - t.t0) / HOLD;
    if (progress >= 1) {
      t.text += letter;
      t.locked = true;
      t.tc = now;
      progress = 1;
      render();
    }
  }

  async function infer(b) {
    const mirrorInput = Boolean($(ids.mir)?.checked);
    cctx.save();
    cctx.fillStyle = "#808080";
    cctx.fillRect(0, 0, SIZE, SIZE);
    if (mirrorInput) {
      cctx.translate(SIZE, 0);
      cctx.scale(-1, 1);
    }
    cctx.drawImage(video, b.x, b.y, b.side, b.side, 0, 0, SIZE, SIZE);
    cctx.restore();

    const d = cctx.getImageData(0, 0, SIZE, SIZE).data;
    const px = SIZE * SIZE;
    const f = new Float32Array(3 * px);
    for (let i = 0; i < px; i++) {
      f[i] = (d[4 * i] / 255 - MEAN[0]) / STD[0];
      f[px + i] = (d[4 * i + 1] / 255 - MEAN[1]) / STD[1];
      f[2 * px + i] = (d[4 * i + 2] / 255 - MEAN[2]) / STD[2];
    }

    const t0 = performance.now();
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", f, [1, 3, SIZE, SIZE]) });
    const ms = performance.now() - t0;
    if (!running) return;

    const p = softmax(Array.from(out[session.outputNames[0]].data));
    let idx = 0;
    for (let i = 1; i < p.length; i++) if (p[i] > p[idx]) idx = i;

    pushHist(p[idx] >= CONF ? idx : -1);
    const stable = stableLetter();
    last = { letter: stable, conf: p[idx], ms };
    typerUpdate(stable, performance.now() / 1000);
  }

  function loop() {
    if (!running) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (w) {
      if (view.width !== w) view.width = w;
      if (view.height !== h) view.height = h;

      const mirror = facing === "user";
      const mx = x => (mirror ? w - x : x);

      vctx.save();
      if (mirror) {
        vctx.translate(w, 0);
        vctx.scale(-1, 1);
      }
      vctx.drawImage(video, 0, 0, w, h);
      vctx.restore();

      if (!busy && landmarker && session) {
        let lm = null;
        try {
          lm = landmarker.detectForVideo(video, performance.now()).landmarks?.[0] || null;
        } catch {}
        if (lm) {
          curPts = lm;
          curBox = handBox(lm, w, h);
          busy = true;
          infer(curBox)
            .catch(e => setStatus(`辨識錯誤：${e.message}`, true))
            .finally(() => { busy = false; });
        } else {
          curPts = null;
          curBox = null;
          pushHist(-1);
          last = { letter: null, conf: 0, ms: 0 };
          typerUpdate(null, performance.now() / 1000);
        }
      }

      if (curBox && curPts) {
        const b = curBox;
        vctx.lineWidth = 3;
        vctx.strokeStyle = "#5cc8ff";
        vctx.strokeRect(mirror ? w - b.x - b.side : b.x, b.y, b.side, b.side);
        vctx.fillStyle = "#ffd54f";
        for (const p of curPts) {
          vctx.beginPath();
          vctx.arc(mx(p.x * w), p.y * h, 4, 0, Math.PI * 2);
          vctx.fill();
        }
      }

      vctx.font = "bold 28px sans-serif";
      vctx.fillStyle = "#5cc8ff";
      vctx.fillText(
        curBox ? `${last.letter || "?"}  ${last.conf.toFixed(2)}  ${last.ms.toFixed(0)}ms` : "沒偵測到手",
        curBox ? Math.max(8, mx(curBox.x + (mirror ? curBox.side : 0))) : 100,
        curBox ? Math.max(32, curBox.y - 10) : 40
      );
      setProgress(progress);
    }
    requestAnimationFrame(loop);
  }

  async function start() {
    const startBtn = $(ids.start);
    if (startBtn) startBtn.disabled = true;
    try {
      setStatus("開啟相機…");
      await openCam();
      if (!session || !landmarker) {
        setStatus("載入模型…（首次需下載，請稍候）");
        await loadModels();
      }
      running = true;
      setBtns();
      setStatus("把手放進畫面，比出字母。");
      requestAnimationFrame(loop);
    } catch (e) {
      releaseCam();
      setStatus(`啟動失敗：${e.name || "Error"}｜${e.message}`, true);
      setBtns();
    }
  }

  function loadCfg() {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "{}");
    } catch {
      return {};
    }
  }

  async function sendTG() {
    const text = typer.text.trim();
    if (!text) return setStatus("沒有內容可送出。");
    const { token, chat } = loadCfg();
    if (token && chat) {
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chat, text })
        });
        if (r.ok) {
          typer.text = "";
          render();
          return setStatus("已送出到 Telegram。");
        }
        setStatus(`Bot 送出失敗（HTTP ${r.status}），改用分享選單。`, true);
      } catch {
        setStatus("Bot 連線失敗，改用分享選單。", true);
      }
    }
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    location.href = `https://t.me/share/url?url=${encodeURIComponent(text)}`;
  }

  const startEl = $(ids.start);
  const stopEl = $(ids.bStop);
  const spaceEl = $(ids.bSpace);
  const backEl = $(ids.bBack);
  const clearEl = $(ids.bClear);
  const sendEl = $(ids.bSend);
  const flipEl = $(ids.bFlip);
  const saveEl = $(ids.bSave);
  const tokEl = $(ids.tok);
  const chatEl = $(ids.chat);

  if (startEl) startEl.onclick = start;
  if (stopEl) stopEl.onclick = stopCam;
  if (spaceEl) spaceEl.onclick = () => { typer.text += " "; render(); };
  if (backEl) backEl.onclick = () => { typer.text = typer.text.slice(0, -1); render(); };
  if (clearEl) clearEl.onclick = () => { typer.text = ""; render(); };
  if (sendEl) sendEl.onclick = sendTG;
  if (flipEl) flipEl.onclick = async () => {
    facing = facing === "user" ? "environment" : "user";
    if (running) {
      try {
        await openCam();
      } catch (e) {
        setStatus(`無法切換鏡頭：${e.message}`, true);
      }
    }
  };
  if (saveEl) saveEl.onclick = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        token: tokEl?.value.trim() || "",
        chat: chatEl?.value.trim() || ""
      }));
      setStatus("Telegram 設定已儲存。");
    } catch {
      setStatus("此瀏覽器無法儲存設定。", true);
    }
  };

  const cfg = loadCfg();
  if (tokEl) tokEl.value = cfg.token || "";
  if (chatEl) chatEl.value = cfg.chat || "";
  render();

  return { start, stopCam, sendTG, getText: () => typer.text };
}
