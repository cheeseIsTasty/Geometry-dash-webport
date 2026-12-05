(async function initGame() {
  const statusEl = document.getElementById("status"); // Optional loading text element

  function updateStatus(msg) {
    console.log(msg);
    if (statusEl) statusEl.textContent = msg;
  }

  try {
    // 1. Load config.json
    updateStatus("Loading configuration...");
    const configRes = await fetch("./config.json");
    if (!configRes.ok) throw new Error(`Failed to load config.json (${configRes.status})`);
    const config = await configRes.json();

    // 2. Fetch game/assets.pak as an ArrayBuffer
    updateStatus("Downloading game/assets.pak...");
    const assetsRes = await fetch(config.paths.assets);
    if (!assetsRes.ok) throw new Error(`Failed to fetch ${config.paths.assets} (${assetsRes.status})`);
    const assetsBuffer = await assetsRes.arrayBuffer();

    // 3. Fetch game.wasm as an ArrayBuffer
    updateStatus("Downloading game.wasm...");
    const wasmRes = await fetch(config.paths.wasm);
    if (!wasmRes.ok) throw new Error(`Failed to fetch ${config.paths.wasm} (${wasmRes.status})`);
    const wasmBuffer = await wasmRes.arrayBuffer();

    // 4. Configure the global Module object before game.js executes
    window.Module = {
      canvas: document.getElementById(config.canvasId || "canvas"),
      wasmBinary: wasmBuffer,
      preRun: [
        function () {
          // Mount assets.pak into the virtual filesystem so game.js can read it
          if (typeof FS !== "undefined") {
            FS.mkdir("/game");
            FS.writeFile("/game/assets.pak", new Uint8Array(assetsBuffer));
          }
        }
      ],
      print: (text) => console.log("[GD]", text),
      printErr: (text) => console.error("[GD Error]", text),
      onRuntimeInitialized: () => {
        updateStatus("Ready!");
      }
    };

    // 5. Dynamically load game.js
    updateStatus("Starting engine...");
    const script = document.createElement("script");
    script.src = config.paths.engine;
    script.async = true;
    script.onerror = () => {
      throw new Error(`Failed to load script: ${config.paths.engine}`);
    };
    document.body.appendChild(script);

  } catch (err) {
    updateStatus(`Error: ${err.message}`);
    console.error(err);
  }
})();
