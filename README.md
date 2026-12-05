<div align="center">
# credits to alexbloops for some files
# Geometry Dash Web Port

**An unofficial, browser-based loader for a Geometry Dash web port.**
No installs. No downloads. Just open the page and play.

[![Play](https://img.shields.io/badge/Play-Live%20Site-brightgreen?style=for-the-badge)](https://cheeseistasty.github.io/Geometry-dash-webport/)
[![Deploy](https://img.shields.io/github/actions/workflow/status/cheeseistasty/Geometry-dash-webport/pages.yml?style=for-the-badge&label=Deploy)](https://github.com/cheeseistasty/Geometry-dash-webport/actions)
[![Pages](https://img.shields.io/badge/Hosted%20on-GitHub%20Pages-blue?style=for-the-badge)](https://pages.github.com/)

[**Play now**](https://cheeseistasty.github.io/Geometry-dash-webport/) · [Report a bug](https://github.com/cheeseistasty/Geometry-dash-webport/issues) · [Request a feature](https://github.com/cheeseistasty/Geometry-dash-webport/issues)

</div>

---

<!-- Add a screenshot or GIF here:
<p align="center"><img src="docs/screenshot.png" width="700" alt="Screenshot"></p>
-->

## Features

- **Instant loading screen** with a live progress counter (`Loading assets (0%)`)
- **Parallel asset downloads** with real byte-based progress
- **No double downloads**: preloaded files are served straight to the game
- **Zero dependencies**: plain HTML and JavaScript, no build step
- **Auto-deploys** to GitHub Pages on every push
- **Configurable**: change what loads by editing one JSON file

## Play 

Open **https://cheeseistasty.github.io/Geometry-dash-webport/** in any modern desktop browser (Chrome, Edge, Firefox, Safari).

> **Tip:** if the page stays on the loading screen, hard refresh with `Ctrl + Shift + R` (`Cmd + Shift + R` on Mac) or try another browser.

## How it works

1. `index.html` shows a black screen with centered loading text.
2. `loader.js` reads `config.json` and downloads every listed asset, updating the percentage as bytes arrive.
3. Downloaded files are held in memory and handed to the game's own `fetch()` calls.
4. When everything is ready, the game scripts run in order and the canvas replaces the loading text.

## Project structure

```
.
├── index.html          # Loading screen and canvas
├── loader.js           # Asset preloader with progress counter
├── config.json         # Lists assets and scripts to load
├── game/               # Port files (assets, wasm, JS)
└── .github/workflows/
    └── pages.yml       # GitHub Pages deployment
```

## Configuration

Edit `config.json`:

| Key | Description |
| --- | --- |
| `baseUrl` | Optional prefix for all paths, such as a CDN URL |
| `assets` | Files to prefetch (these drive the percentage) |
| `scripts` | JavaScript files to run after loading, in order |

```json
{
  "baseUrl": "",
  "assets": ["game/assets.pak", "game/game.wasm"],
  "scripts": ["game/game.js"]
}
```

## Run locally

The page must be served over HTTP (it will not work from `file://`):

```bash
git clone https://github.com/cheeseistasty/Geometry-dash-webport.git
cd Geometry-dash-webport
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Deploy your own copy

1. Fork this repository.
2. Go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Push to `main`. The workflow publishes your site automatically.

Keep all paths relative (no leading `/`) so the site works from a project path.

## FAQ

**The percentage never moves.**
Check that every path in `config.json` exists. A wrong path shows a "Failed to load" message instead.

**Does it work on mobile?**
The loader does, but the game is designed for keyboard or mouse input.

**Can I host big files?**
GitHub Pages allows 1 GB per site and 100 MB per file. Host larger assets elsewhere and set `baseUrl`.

## Contributing

Issues and pull requests are welcome. For larger changes, open an issue first to discuss what you'd like to change.

## Credits

- Web port by **Bog**
- Loader and deployment by [cheeseistasty](https://github.com/cheeseistasty)

## License

The loader code in this repository (`index.html`, `loader.js`, workflow files) is released under the [MIT License](LICENSE). Add a `LICENSE` file to match. This license does **not** cover Geometry Dash or any of its assets.

## Disclaimer

This is an unofficial fan project. It is not affiliated with, endorsed by, or sponsored by RobTop Games. Geometry Dash and all related names, characters, and assets are the property of their respective owners. Only host files you have the right to distribute, and support the creators by buying the official game.
