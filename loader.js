(async () => {
  const label = document.getElementById("loading");
  const canvas = document.getElementById("game");
  const errBox = document.getElementById("err-box");
  const errMsg = document.getElementById("err-msg");
  const setText = (t) => { if (label) label.textContent = t; };

  const showError = (msg) => {
    if (!errBox || !errMsg) return;
    errMsg.textContent = String(msg);
    errBox.classList.add("show");
  };

  window.addEventListener("error", (e) => showError(e.message || e.error || "Unknown script error"));
  window.addEventListener("unhandledrejection", (e) => showError(e.reason?.message || e.reason || "Promise failed"));

  let config;
  try {
    const r = await fetch("config.json?v=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    config = await r.json();
  } catch (e) {
    showError("config.json error: " + e.message);
    return setText("Failed to load config.json");
  }

  const base = config.baseUrl || "./";
  const urlFor = (p) => (/^https?:\/\//.test(p) ? p : base + p);

  const wasmParts = config.wasmParts || [];
  const dataParts = config.dataParts || [];
  const allParts = [...wasmParts, ...dataParts];
  const progress = new Array(allParts.length).fill(0);

  const updateProgress = () => {
    const pct = allParts.length
      ? Math.floor((progress.reduce((a, b) => a + b, 0) / allParts.length) * 100)
      : 100;
    setText(`Loading assets (${pct}%)`);
  };
  updateProgress();

  async function downloadPart(path, idx) {
    const res = await fetch(urlFor(path));
    if (!res.ok) throw new Error(`${path} (HTTP ${res.status})`);
    const total = Number(res.headers.get("content-length")) || 0;
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      progress[idx] = total ? Math.min(got / total, 0.99) : 0.5;
      updateProgress();
    }

    progress[idx] = 1;
    updateProgress();
    return new Blob(chunks);
  }

  let wasmBlob, dataBlob;
  try {
    const blobs = await Promise.all(allParts.map((p, i) => downloadPart(p, i)));
    wasmBlob = new Blob(blobs.slice(0, wasmParts.length), { type: "application/wasm" });
    dataBlob = new Blob(blobs.slice(wasmParts.length), { type: "application/octet-stream" });
  } catch (e) {
    showError("Asset error: " + e.message);
    return setText("Failed to load: " + e.message);
  }

  const wasmUrl = URL.createObjectURL(wasmBlob);
  const dataUrl = URL.createObjectURL(dataBlob);

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.endsWith("gd_web.wasm")) return realFetch(wasmUrl, init);
    if (url.endsWith("gd_web.data")) return realFetch(dataUrl, init);
    return realFetch(input, init);
  };

  const realOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (typeof url === "string") {
      if (url.endsWith("gd_web.wasm")) url = wasmUrl;
      else if (url.endsWith("gd_web.data")) url = dataUrl;
    }
    return realOpen.call(this, method, url, ...rest);
  };

  // Alias getElementById("canvas") to #game in case gd_web.js looks for "canvas"
  const origGetById = document.getElementById.bind(document);
  document.getElementById = (id) => (id === "canvas" ? canvas : origGetById(id));

  window.Module = {
    canvas: canvas,
    printErr: (text) => {
      if (text && !text.includes("Calling stub")) showError("Engine: " + text);
    },
    locateFile: (file) => {
      if (file.endsWith(".wasm")) return wasmUrl;
      if (file.endsWith(".data")) return dataUrl;
      return urlFor(file);
    }
  };

  setText("Starting engine...");
  if (canvas) {
    canvas.style.display = "block";
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  for (const src of config.scripts || []) {
    try {
      const res = await fetch(urlFor(src));
      if (!res.ok) throw new Error(`${src} (HTTP ${res.status})`);
      const code = await res.text();
      const s = document.createElement("script");
      s.textContent = code;
      document.body.appendChild(s);
    } catch (e) {
      showError("Script error: " + e.message);
      return setText("Failed to load script: " + e.message);
    }
  }

  if (label) label.style.display = "none";
  if (canvas) canvas.focus();
})();
