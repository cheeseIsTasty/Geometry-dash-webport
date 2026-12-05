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

  const partStore = {}; // filename -> ArrayBuffer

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

    const buf = await new Blob(chunks).arrayBuffer();
    const fileName = path.split("/").pop();
    partStore[fileName] = buf;
    progress[idx] = 1;
    updateProgress();
    return buf;
  }

  let wasmBinary, dataBinary;
  try {
    const buffers = await Promise.all(allParts.map((p, i) => downloadPart(p, i)));
    wasmBinary = await new Blob(buffers.slice(0, wasmParts.length)).arrayBuffer();
    dataBinary = await new Blob(buffers.slice(wasmParts.length)).arrayBuffer();
  } catch (e) {
    showError("Asset error: " + e.message);
    return setText("Failed to load: " + e.message);
  }

  // Intercept fetch() for gd_web.wasm, gd_web.data, or any .part file
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    const fileName = url.split("?")[0].split("/").pop();
    if (fileName === "gd_web.wasm") {
      return Promise.resolve(new Response(wasmBinary, {
        status: 200,
        headers: { "Content-Type": "application/wasm" }
      }));
    }
    if (fileName === "gd_web.data") {
      return Promise.resolve(new Response(dataBinary, {
        status: 200,
        headers: { "Content-Type": "application/octet-stream" }
      }));
    }
    if (partStore[fileName]) {
      return Promise.resolve(new Response(partStore[fileName], {
        status: 200,
        headers: { "Content-Type": "application/octet-stream" }
      }));
    }
    return realFetch(input, init);
  };

  // Intercept XHR for gd_web.data or any .part file
  const realOpen = XMLHttpRequest.prototype.open;
  const realSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    if (typeof url === "string") {
      const fileName = url.split("?")[0].split("/").pop();
      if (fileName === "gd_web.data") {
        this._cachedBuf = dataBinary;
      } else if (partStore[fileName]) {
        this._cachedBuf = partStore[fileName];
      }
    }
    return realOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    if (this._cachedBuf) {
      const buf = this._cachedBuf;
      Object.defineProperty(this, "readyState", { value: 4 });
      Object.defineProperty(this, "status", { value: 200 });
      Object.defineProperty(this, "response", { value: buf });
      Object.defineProperty(this, "responseText", { value: "" });
      setTimeout(() => {
        if (this.onreadystatechange) this.onreadystatechange();
        if (this.onload) this.onload();
        if (this.onloadend) this.onloadend();
      }, 0);
      return;
    }
    return realSend.apply(this, args);
  };

  const origGetById = document.getElementById.bind(document);
  document.getElementById = (id) => (id === "canvas" ? canvas : origGetById(id));

  window.Module = {
    canvas: canvas,
    wasmBinary: wasmBinary,
    print: (text) => {
      console.log("[GD]", text);
      if (text && /error|fail|abort|unable|missing/i.test(text)) {
        showError("Engine log: " + text);
      }
    },
    printErr: (text) => {
      if (text && !text.includes("Calling stub")) showError("Engine: " + text);
    },
    locateFile: (file) => urlFor(file)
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
