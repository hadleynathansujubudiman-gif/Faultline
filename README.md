# Faultline

A calm, animated SaaS diagnostic dashboard for teachers to spot shared reasoning patterns in anonymised class answers, track interventions over time, and keep rich teaching notes locally.

## Features

- **Dark & Light Mode** — Botanical charcoal dark theme and warm paper light theme, persisted in `localStorage` with system preference detection.
- **Interactive 3D Signal Orbital Map** — Lazy-loaded Three.js / React Three Fiber orbital constellation whose satellite size, color, and orbit reflect cluster counts and types (`Revisit`, `Check`, `Strength`), with pointer-tracking tilt and hover tooltips.
- **Smooth Motion & Scroll** — Lenis smooth wheel scrolling, GSAP page transitions and staggered reveals, Framer Motion toasts, and React Bits / 21st.dev components (`BlurText`, `BranchedMenu`, `BellToggle`, `SpotlightCard`, `CountUp`, `SeismoWave`).
- **Physics Teaching Notes** — Matter.js `FolderFloat` interactive notes shelf on the dashboard, rich-text editor with image upload/paste and color tones, and a 3D draggable `PaperCrumple` delete interaction with Undo.
- **Local-First Analysis + Optional AI Backend** — Works out of the box with a local sample engine and TXT/CSV uploads. Set `ANTHROPIC_API_KEY` in `.env` (see `.env.example`) to enable live Claude analysis via `server.mjs`.
- **Intervention History & Export** — Compare matching misconception cluster deltas across reports, delete with Undo, copy lesson moves, or export `.txt` summaries.
- **UI Sound Feedback** — Synthesized Web Audio sound profiles toggled via the topbar bell.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:4173`.

## Production Build

```bash
npm run build
npm run preview
```
