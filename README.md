# Ankit Raj — Portfolio & NEMO Sonar Lab

Personal portfolio and interactive project dossier for **Ankit Raj** (`aktr.me`), built with React, Vite, HTML5 Canvas, and custom CSS tokens.

## Features

### Portfolio (`src/main.jsx`, `src/HeroWorkbench.jsx`)
- **Interactive Hero Field**: Borderless HTML5 `<canvas>` supporting `Waves` and `Lattice` modes that react to cursor movement and emit acoustic ripples on click.
- **Field Notes & Work Showcase**: Tabbed notes (`Method`, `Acoustics`, `Craft`), a featured **NEMO** card with a live embedded sonar preview and expandable 3-stage architecture drawer, plus an inspection modal for ongoing systems studies.
- **Interactive Shell & Toolkit**: Clickable skill pills with usage context alongside a working terminal (`help`, `whoami`, `stack`, `nemo`, `theme`, `contact`, `ls`, `clear`) with command history (`↑` / `↓`).
- **Light & Dark Themes**: Gallery Alabaster / Signal Vermilion light theme and Carbon / Luminous Vermilion dark theme persisted in `localStorage`.

### NEMO Dossier (`src/NemoPage.jsx`, `src/SonarWaterfall.jsx`)
- **Interactive Side-Scan Sonar Waterfall**: Hardware-accelerated offscreen `<canvas>` simulation switching between `RAW .XTF`, `LEE + CLAHE`, and `CASCADED AI` (`YOLO26n INT8 + Attention U-Net`), with gain control, `1X/2X` speed toggle, shadow HUD toggle, hover slant-range crosshair, and clickable targets (`GHOST_NET`, `METAL_DRUM`, and shadow-rejected `ROCK_CLUTTER`).
- **6-Stage Pipeline Explorer**: Interactive stage-by-stage walkthrough from `.XTF` ingestion (`pyxtf`) through FastAPI/WebSocket telemetry.
- **Shadow Height Physics Estimator**: Real-time Stage 04 calculator computing estimated object height and ground range from AUV altitude, slant range, and acoustic shadow length.
- **Engineering Reference**: Feasibility breakdown, acoustic risk/mitigation table, tabbed stakeholder impact views, and academic literature references.

## Project Structure

```text
├── .github/workflows/deploy.yml   # GitHub Pages CI/CD workflow
├── public/
│   ├── CNAME                      # Custom domain (aktr.me)
│   └── logo.svg                   # Monogram mark
├── src/
│   ├── main.jsx                   # Portfolio app, CLI, and hash routing (#/project/nemo)
│   ├── HeroWorkbench.jsx          # Interactive hero waves/lattice canvas
│   ├── NemoPage.jsx               # NEMO dossier, pipeline explorer & physics estimator
│   ├── SonarWaterfall.jsx         # Offscreen-buffered SSS waterfall simulator
│   ├── styles.css                 # Theme tokens and portfolio layout styles
│   └── nemo.css                   # NEMO dossier & sonar lab styles
├── index.html
├── package.json
└── vite.config.js
```

## Tech Stack

- **React 18** (`react`, `react-dom`)
- **Vite 6**
- **Lucide React**
- **HTML5 2D Canvas** & **Vanilla CSS** (`Space Grotesk`, `Inter`, `JetBrains Mono`)

## Local Development

```bash
npm install
npm run dev
```

To create and preview a production build locally:

```bash
npm run build
npm run preview
```

> **Windows note:** If the local folder path contains `&`, `cmd.exe` may split `.cmd` shims inside `node_modules/.bin`. Run Vite directly via Node if needed: `node node_modules/vite/bin/vite.js`.

## Deployment

Pushes to `main` trigger [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds `./dist` with Node 24 (`npm ci && npm run build`) and deploys to GitHub Pages with custom domain `aktr.me` (`public/CNAME`).
