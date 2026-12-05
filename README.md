# Geometry Dash Web Port

A browser-based loader for a Geometry Dash web port. It shows a black loading screen with a live percentage (`Loading assets (0%)`), downloads the game files, then starts the game.

**Play it here:** https://cheeseistasty.github.io/Geometry-dash-webport/

## How it works

1. `index.html` shows a black screen with centered loading text.
2. `loader.js` reads `config.json` and downloads every listed asset, updating the percentage as bytes arrive.
3. Downloaded files are cached in memory and served to the game's own `fetch()` calls, so nothing is downloaded twice.
4. Once everything is ready, the game scripts run in order and the canvas replaces the loading text.

## Project structure

```
.
├── index.html      # Loading screen and canvas
├── loader.js       # Asset preloader with progress counter
├── config.json     # Lists assets and scripts to load
├── game/           # Port files (assets, wasm, JS)
└── .github/
    └── workflows/
        └── pages.yml   # GitHub Pages deployment
```

## Configuration

Edit `config.json`:

| Key | Description |
| --- | --- |
| `baseUrl` | Optional prefix for all paths, such as a CDN URL |
| `assets` | Files to prefetch (these drive the percentage) |
| `scripts` | JavaScript files to run after loading, in order |

Example:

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
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy to GitHub Pages

1. Push the files to the `main` branch.
2. Go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` publishes the site on every push.

Because the site is served from a project path (`/Geometry-dash-webport/`), keep all paths in `config.json` and the code relative, with no leading `/`.

## Notes

- Only `fetch()` requests are intercepted. If the port uses `XMLHttpRequest`, read files from `window.GD_ASSETS` instead.
- GitHub Pages limits: 1 GB per site, 100 MB per file. Host larger assets elsewhere and set `baseUrl`.

## Credits

- Web port by Bog
- Loader and deployment setup by the repository owner

## Disclaimer

This is an unofficial fan project and is not affiliated with or endorsed by RobTop Games. Geometry Dash and its related assets belong to their respective owners. Only host assets you have the right to distribute.
