// Generic asset preloader: fetches everything listed in config.json with a
// real progress percentage, caches it, then loads the game's scripts.
// Edit config.json so "assets" and "scripts" point at the files of your port.
(async () => {
  const label = document.getElementById("loading");
  const canvas = document.getElementById("game");
  const setText = (t) => (label.textContent = t);

  let config;
  try {
    const r = await fetch("config.json", { cache: "no-cache" });
    config = await r.json();
  } catch (e) {
    return setText("Failed to load config.json");
  }

  const base = config.baseUrl || "";
  const urlFor = (p) => (/^https?:\/\//.test(p) ? p : base + p);

  // Fetch one file, reporting bytes as they arrive.
  async function download(path, onBytes) {
    const res = await fetch(urlFor(path));
    if (!res.ok) throw new Error(path + " (" + res.status + ")");
    const total = Number(res.headers.get("content-length")) || 0;
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      onBytes(value.length, total);
    }
    return {
      blob: new Blob(chunks, { type: res.headers.get("content-type") || "" }),
      size: got
    };
  }

  // Overall progress: use bytes when sizes are known, else count files.
  const files = config.assets || [];
  const done = new Array(files.length).fill(0);   // 0..1 per file
  const update = () => {
    const pct = files.length
      ? Math.floor((done.reduce((a, b) => a + b, 0) / files.length) * 100)
      : 100;
    setText("Loading assets (" + pct + "%)");
  };
  update();

  const store = {}; // path -> blob
  try {
    await Promise.all(files.map(async (path, i) => {
      let got = 0;
      const { blob, size } = await download(path, (n, total) => {
        got += n;
        done[i] = total ? Math.min(got / total, 0.99) : 0.5;
        update();
      });
      store[path] = blob;
      done[i] = 1;
      update();
    }));
  } catch (e) {
    console.error(e);
    return setText("Failed to load: " + e.message);
  }

  // Serve the prefetched files to the game when it asks for them via fetch(),
  // so nothing is downloaded twice.
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    for (const path of files) {
      const full = new URL(urlFor(path), location.href).href;
      if (new URL(url, location.href).href === full) {
        return Promise.resolve(new Response(store[path], { status: 200 }));
      }
    }
    return realFetch(input, init);
  };
  window.GD_ASSETS = store;      // also available directly if your port wants it
  window.GD_CANVAS = canvas;

  // Load the game's scripts in order.
  for (const src of config.scripts || []) {
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = urlFor(src);
      s.onload = resolve;
      s.onerror = () => reject(new Error(src));
      document.body.appendChild(s);
    }).catch((e) => setText("Failed to load script: " + e.message));
  }

  label.style.display = "none";
  canvas.style.display = "block";
})();
