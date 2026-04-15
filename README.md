# ZoomCap

Chrome Extension for professional screen recordings with cinematic,
spring-physics zoom effects — inspired by Screen Studio, but free and
open source.

[![License: GPL v2+](https://img.shields.io/badge/License-GPL_v2+-blue.svg)](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html)

## Features

- **Screen Recording** — native resolution capture via `getDisplayMedia`
- **Auto-Zoom** — clicks automatically generate cinematic zoom keyframes
- **Spring-Physics Zoom** — overdamped spring interpolation, no bounce
- **Editor** — timeline with draggable keyframes, trim, and spatial crop
- **Cursor Overlay** — transparent ring, double-click ripple highlights
- **Window Frame Mockups** — macOS light/dark, Chrome, minimal
- **Gradient Backgrounds** — 6 presets with padding and border-radius
- **MP4 Export** — WebCodecs + mp4-muxer, H.264 with audio passthrough

No cloud upload, no telemetry, no watermark. Everything runs locally in
the browser.

## Install (for development)

```bash
npm install
npm run build
```

Then load the `dist/` folder in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `dist/` folder

## Usage

1. Click the ZoomCap icon in the toolbar
2. Hit **Start Recording** and pick a screen or window
3. Stop recording → editor opens in a new tab
4. Click events are auto-converted into zoom keyframes
5. Adjust timeline, trim, add a background, export as MP4

## Development

```bash
npm run dev         # Watch mode
npm run typecheck   # TypeScript check (strict)
npm run lint        # ESLint (0 warnings tolerated)
npm run test        # Jest unit tests
```

## Architecture

Chrome Extension Manifest V3 with four isolated contexts communicating
via `chrome.runtime.sendMessage`:

```
background.js   →  Service Worker (orchestration, state)
offscreen.html  →  MediaRecorder + getDisplayMedia
content.js      →  Mouse event tracking
popup.html      →  Start/stop UI
editor.html     →  Timeline, preview, export
```

See [`CLAUDE.md`](CLAUDE.md) for detailed architectural rules.

## Tech Stack

- TypeScript (strict, no `any`)
- Webpack 5
- Vanilla DOM (no frameworks)
- Canvas 2D for compositing
- WebCodecs + [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) for MP4
- Spring-physics zoom engine (requestAnimationFrame)

## Contributing

Issues and pull requests welcome. Run `npm run typecheck && npm run lint`
before submitting.

## License

GNU General Public License v2.0 or later — see [`LICENSE`](LICENSE).

ZoomCap is free software: you can redistribute it and/or modify it under
the terms of the GPL. This is copyleft: any derivative works must be
released under the same license.
