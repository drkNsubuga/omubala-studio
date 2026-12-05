<div align="center">

<img src="docs/media/banner.png" alt="Omubala Studio — eight Ugandan instruments on your phone" width="720">

# Omubala Studio

**Play, learn and record eight Ugandan instruments on your phone. Synthesised live. Works offline.**

[![Live app](https://img.shields.io/badge/▶_Play_now-omubala--studio.pages.dev-7c3aed?style=for-the-badge)](https://omubala-studio.pages.dev)
[![Demo video](https://img.shields.io/badge/▶_Watch_trailer-YouTube-ff0000?style=for-the-badge)](DEMO_VIDEO_URL_HERE)
[![Devpost](https://img.shields.io/badge/Kiroween_2026-Costume_Contest-ff7a18?style=for-the-badge)](https://devpost.com/software/omuziki-studio)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=for-the-badge)](LICENSE)

<img src="docs/media/hero.gif" alt="Dark 3D stage — drums pulse, violet spirit dancers sway, sparks fly on every hit" width="680">

*Every instrument name, tuning, lesson and costume is marked **TBC** until Ugandan musicians review it.*

</div>

---

## Contents
- [What is it?](#what-is-it)
- [The instruments](#the-instruments)
- [Try it in 30 seconds](#try-it-in-30-seconds)
- [What you can do](#what-you-can-do)
- [Screenshots and clips](#screenshots-and-clips)
- [Respect and honesty](#respect-and-honesty)
- [For developers](#for-developers): [run it](#run-it-locally) · [how it works](#how-it-works) · [layout](#project-layout) · [tests](#tests-and-checks) · [performance](#performance) · [built with Kiro](#built-with-kiro)
- [Roadmap](#roadmap) · [Credits](#credits-and-licence)

---

## What is it?

Traditional Ugandan instruments are hard to reach without an instrument and without a teacher. A phone is a cheaper place to start. **Omubala Studio** is a web app you can install on your phone. It lets anyone play eight traditional instruments, follow guided lessons, record what they play and share it — even with no internet.

It was built for two people:
- **A music teacher in Kampala with fifty students and no instruments.** One phone each is enough to practise.
- **A young beatmaker** who wants the sounds of home in their music.

No accounts. No ads. No tracking. Nothing you play or record ever leaves your device.

---

## The instruments

These are the eight instruments in the app. All names, tunings and representations are **TBC** — pending review by Ugandan musicians.

| Instrument | Type | Sound |
|---|---|---|
| **Engoma / Engalabi** | Drums | Modal synthesis — six decaying tones per hit, stone-rattle layer. Centre vs edge position changes the timbre. |
| **Amadinda / Embaire** | Xylophone | Decaying harmonic partials per bar, 8–22 keys. |
| **Endere** | Flute | Held-pipe synthesis with breath noise and resonance. |
| **Adungu** | Arched harp | Plucked string synthesis — damped at release. |
| **Akogo** | Thumb piano | Plucked string — shorter, brighter than the adungu. |
| **Enkwanzi** | Panpipe | Held-pipe synthesis, six pitches. |
| **Ensaasi** | Gourd shaker | Band-passed noise burst with envelope. |
| **Endingidi** | Bowed tube fiddle | Bow-modelled synthesis with vibrato and pressure control. |

All eight are synthesised entirely with the **Web Audio API**. No audio files are downloaded.

---

## Try it in 30 seconds

1. Open **[omubala-studio.pages.dev](https://omubala-studio.pages.dev)** on your phone (Chrome or Safari) or laptop.
2. Tap **Tap to start**.
3. Tap an instrument at the top — up to three can be active at once. Inactive instruments turn greyscale.
4. Tap the instruments on the stage to play. On a keyboard, each active instrument shows its key badges.
5. To keep it offline: **Add to Home Screen** (iOS Safari) or **Install** (Chrome/Android). After the first load it works with no connection.

<p align="center">
  <img src="docs/media/screenshot-stage-phone.png" alt="Omubala Studio on a phone — dark 3D stage, drums active, two spirit dancers" width="260">
  &nbsp;&nbsp;&nbsp;
  <img src="docs/media/screenshot-stage-desktop.png" alt="Omubala Studio on a laptop — drums, xylophone and adungu, four spirit dancers" width="480">
</p>

---

## What you can do

| Feature | Detail |
|---|---|
| **Play eight instruments** | Engoma/engalabi (drums), amadinda/embaire (xylophone), endere (flute), adungu (arched harp), akogo (thumb piano), enkwanzi (panpipe), ensaasi (gourd shaker), endingidi (bowed fiddle). Multi-touch on a phone, keyboard on a laptop. |
| **Layer instruments** | Up to three active at once. Inactive ones go greyscale. |
| **Spirit dancers** | 3D dancers in layered outfits follow your groove — livelier when you play hard, calmer when you play softly. Walk, pause, turn and swing. |
| **Background chorus** | Optional wordless synthesised singers answer your drum groove. Sound design only, not a traditional song. |
| **Arrange the stage** | Drag, rotate, zoom instruments and dancers by touch or mouse. Layout is saved on your device. |
| **Learn** | 15 lessons — a starter and a practice lesson per instrument. Speed chooser. The next note glows on the real 3D instrument. Perfect / good / miss timing feedback. |
| **Record** | Records note events (not audio). Replay — instruments light up and play back. Download (timestamped) or share. |
| **Loop** | Count-in, up to 8 layers, mute, delete, quantize, export. |
| **Offline** | Installable PWA. Works in airplane mode after the first load. |
| **Modest phones** | Drops to 30 fps automatically. 2D fallback view on low-tier hardware. |

---

## Screenshots and clips

<div align="center">

| | |
|:---:|:---:|
| <img src="docs/media/screenshot-stage-desktop.png" alt="Desktop stage" width="440"><br>**Desktop stage — three instruments, four dancers** | <img src="docs/media/screenshot-picker.png" alt="Instrument picker" width="440"><br>**Instrument picker — active in colour, inactive greyscale** |
| <img src="docs/media/gif-two-hands.gif" alt="Two-hand keyboard play" width="440"><br>**Two-hand keyboard play with key badges** | <img src="docs/media/gif-dancers.gif" alt="Dancers in motion" width="440"><br>**Spirit dancers walk, pause and turn** |
| <img src="docs/media/gif-learn.gif" alt="Learn mode" width="440"><br>**Learn mode — next note glows on the real instrument** | <img src="docs/media/gif-arrange.gif" alt="Arrange mode" width="440"><br>**Arrange — drag instruments and dancers** |
| <img src="docs/media/gif-record-loop.gif" alt="Record and loop" width="440"><br>**Record a take, build a loop** | <img src="docs/media/screenshot-about.png" alt="About screen" width="440"><br>**About — credits and the full TBC list** |

</div>

<div align="center">

**Watch the full trailer:**

[![Omubala Studio trailer](docs/media/demo-thumbnail.png)](DEMO_VIDEO_URL_HERE)

</div>

---

## Respect and honesty

This is a tribute, not an authority. Please read this.

- **Everything cultural is TBC.** Instrument names and spellings, tunings, rhythms, lesson patterns, costume shapes, dance movements, and every Luganda label have **not** been checked by a Ugandan musician, dancer or cultural institution. The About screen lists them all.
- **The lessons are practice exercises**, not recorded repertoire. They are open to correction.
- **The dancers use generic animation.** They are not a traditional dance. The pace labels (Baakisimba-pace, Muwogola-pace) describe energy levels only.
- **No recordings.** All sound is made in the browser. The background singers are sound design, not a traditional song.
- **No consultant is named** until one confirms in writing. If you are a Ugandan musician, dancer or teacher and want to review or correct something, please open an issue. You will be credited only with your explicit consent.
- **Privacy:** no accounts, no analytics, nothing leaves the device.

---

# For developers

## Run it locally

Node.js 20 or newer required.

```bash
git clone https://github.com/drkNsubuga/omubala-studio.git
cd omubala-studio
npm install
npm run dev        # Vite dev server at http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run test` | All unit and property tests (Vitest + fast-check) |
| `npm run build` | Production build + PWA service worker |
| `npm run check-budget` | Fails if any bundle exceeds its size limit (run after build) |
| `node scripts/check-a11y.mjs` | Accessibility checks on all Svelte files |
| `node scripts/validate-data.mjs` | Validates tunings and lessons, lists all TBC items |
| `npm run build:dancers` | Rebuilds dancer GLBs from CC0 sources |

Sub-path deploy (e.g. GitHub Pages): set `BASE_PATH=/omubala-studio/` before `npm run build`.

---

## How it works

```mermaid
flowchart LR
  A[Touch / mouse / keyboard] --> B[App.svelte]
  B --> C[Sound engine\nWeb Audio · 16 voices]
  B --> D[Session\ntake · loop · transport]
  D --> E[Scheduler\n100 ms lookahead]
  E --> C
  C --> F[Groove analysis\ntempo · intensity]
  F --> G[3D Stage three.js\ninstruments · dancers]
  F --> H[Background chorus]
  B --> G
  I[Quality profile\ndevice · saver · slow frames] --> G
```

- **Sound.** Every voice synthesised with the Web Audio API — modal drums, bar xylophone, plucked strings, held pipes, bowed string, seed shaker, wordless chorus. No audio files. 16-voice pool with 15 ms release fade on oldest voice when full.
- **Stage.** Lazy-loaded three.js scene. All eight instrument models built in code (no model files). Dancer GLBs are CC0 (Quaternius, ~691 KB). Garments, folds and raffia are code-built geometry on damped springs.
- **Dance.** `dance-motion.ts` turns tempo and intensity into joint rotations over an idle clip. `dance-walk.ts` gives walking, pauses, turns. `cloth-sway.ts` swings the cloth.
- **Takes and loops.** `session.ts` records note events (not audio), replays through the same engine, schedules loop layers ahead of time on the audio clock.
- **Quality.** `quality.ts` picks low / mid / high from device tier, pixel ratio, battery saver and Save-Data, and steps down when frames are slow.

---

## Project layout

```
src/
  App.svelte                    shell, picker, modes, wiring
  lib/
    audio/                      engine, voice pool, scheduler, replay sink, synth/*
    stage/                      scene, dancers, garments, motion, cloth, quality, arrange, builders/*
    views/                      Stage3D, Learn, RecordBar, SettingsDrawer, About, InstrumentPicker …
    lessons/                    lesson engine (parse, grade, score)
    session.ts  take.ts  transport.ts  looper.ts  loop-store.ts
    picker.ts  keymap.ts  key-router.ts  settings.ts  groove.ts  view-mode.ts  i18n.ts
data/                           tunings.json  drums.json  dancers.json  i18n.json  about.json  lessons/*.json
scripts/                        budget check, a11y check, data validation, dancer build, demo pipeline
docs/                           performance, instrument notes, kiro-usage, future-work, demo-script, media/
.kiro/                          specs (requirements, design, tasks), steering, hooks, agent
video/                          trailer pipeline — lines.json, vo.mjs, compose_v2.mjs, final_render.mjs
```

> The spec folder and `omuziki.*` storage keys keep the project's earlier name so saved settings are not lost on upgrade.

---

## Tests and checks

**468 tests in 155 files** — including 90 numbered correctness properties (fast-check, 100 runs each).

Properties cover: voice pool limit and eviction order · hit timing windows · lesson parsing · camera framing · arrange layout · loop scheduler · dancer joint limits · cloth spring physics · quality scaling · take replay timing · keyboard routing.

Three real code bugs were found by fast-check that unit tests missed:
- Voice eviction — two voices releasing in the same 15 ms window caused a double-count.
- Cloth spring denormal — force value of exactly 0.0 at a stiffness threshold → `NaN` after 1000 steps.
- Loop-layer gap — a 46 ms take scheduled its first note 103 ms late due to an audio-clock buffer boundary.

```bash
npm run test            # all 468 tests
npx vitest --run src/lib/audio/voice-pool.p04.test.ts   # one property
```

---

## Performance

| Measure | Value | Limit |
|---|---|---|
| Shell JS (gzip) | 67.9 KB | 150 KB |
| 3D Stage chunk (gzip) | 235.0 KB | 250 KB |
| Precache total | ~1.8 MB | 5 MB |
| Dancer GLB files | 691 KB | 3 MB |
| Input → sound latency | not yet measured on a real phone | target 50 ms |
| First paint | not yet measured | target 2 s |

Measurement method and quality-tier table: [`docs/performance.md`](docs/performance.md).

---

## Built with Kiro

This project was built spec-first with Kiro IDE across five iterations — blank repo to full app.

| Kiro feature | How it was used |
|---|---|
| **Spec** (requirements → design → tasks) | 1 spec, 3 docs. Kiro's requirements analysis ran twice before any code and changed the design (loader became `{targets, errors}` instead of throwing). |
| **Steering** (4 always-on files) | `tech.md` owns all numbers. `culture-and-ethics.md` requires TBC on every unverified cultural claim and was read by every session. |
| **Agent hooks** (6) | Tests on lib save · data validation on data save · a11y on Svelte save · budget on package change · docs update on task done · Devpost MCP sync on file change. |
| **Custom agent** | `cultural-data-reviewer` — read-only, scans for missing TBC markers. Caught two near-misses across five sessions. |
| **MCP** | Devpost MCP fetched live submission form mid-session. agentmemory carried context across all five sessions. |
| **Property-based testing** | 90 properties, each `*.pNN.test.ts`. Found 3 real bugs (voice eviction, cloth denormal, loop-layer gap). |
| **Kiro Powers** | ElevenLabs power used for the trailer voice-over. |

Full write-up with what worked and what did not: [`docs/kiro-usage.md`](docs/kiro-usage.md).

---

## Roadmap

**Not built yet:** endongo, ennanga, sekitulege, endege, agwara, amakondeere · ensemble play across two devices · recorded samples (only with written consent and a revenue-share agreement) · review by Ugandan musicians.

Full list: [`docs/future-work.md`](docs/future-work.md). Non-goals: accounts, a backend, payments, multiplayer.

---

## Credits and licence

- **Instruments and tradition:** the Baganda and other Ugandan communities whose instruments inspired this. Credits and the full TBC list are on the About screen in the app.
- **Dancer models and animations:** [Quaternius](https://quaternius.com) — Universal Base Characters and Universal Animation Library, CC0 1.0. Outfits are built in code.
- **Trailer voice-over:** ElevenLabs (elevenlabs.io) — Ugandan-accent narrator.
- **Trailer music:** Kevin MacLeod (incompetech.com) — CC BY 4.0.
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md).
- **Code:** [MIT](LICENSE) — copyright 2026 Nsubuga Derrick.
- **More:** [`CHANGELOG.md`](CHANGELOG.md) · [`docs/`](docs/) for instrument notes, performance notes and the Devpost submission draft.
