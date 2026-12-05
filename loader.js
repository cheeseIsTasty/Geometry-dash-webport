(async () => {
  const label = document.getElementById("loading");
  const canvas = document.getElementById("game");
  const setText = (t) => { if (label) label.textContent = t; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let config;
  try {
    const r = await fetch("config.json", { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    config = await r.json();
  } catch (e) {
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
    if (!res.ok) throw new Error(`${path} (${res.status})`);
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
    console.error(e);
    return setText("Failed to load: " + e.message);
  }

  const wasmUrl = URL.createObjectURL(wasmBlob);
  const dataUrl = URL.createObjectURL(dataBlob);

  // Serve merged blobs to fetch() and XHR requests from gd_web.js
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

  window.Module = {
    canvas: canvas,
    locateFile: (file) => {
      if (file.endsWith(".wasm")) return wasmUrl;
      if (file.endsWith(".data")) return dataUrl;
      return urlFor(file);
    },
    onRuntimeInitialized: async () => {
      setText("Port by Bog — Made by Death Corridor");
      await sleep(2500);
      if (label) label.style.display = "none";
      if (canvas) {
        canvas.style.display = "block";
        canvas.style.visibility = "visible";
      }
    }
  };

  // Fetch gd_web.js and run it right after showing your credit text
  setText("Port by Bog — Made by Death Corridor");
  for (const src of config.scripts || []) {
    try {
      const res = await fetch(urlFor(src));
      if (!res.ok) throw new Error(`${src} (${res.status})`);
      const code = await res.text();
      const s = document.createElement("script");
      s.textContent = code;
      document.body.appendChild(s);
    } catch (e) {
      console.error(e);
      return setText("Failed to load script: " + e.message);
    }
  }
})();
