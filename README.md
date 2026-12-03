<div align="center">

<!-- PLACEHOLDER: banner image. Add docs/media/banner.png -->
<img src="docs/media/banner.png" alt="Omubala Studio banner" width="720">

# Omubala Studio

**Play, learn and record eight Ugandan instruments on your phone. Works offline.**

[Live app](LIVE_URL_HERE) · [Demo video](DEMO_VIDEO_URL_HERE) · [Devpost entry](DEVPOST_URL_HERE) · [Docs](docs/)

<!-- PLACEHOLDER: hero GIF, a drum groove with dancers and sparks. Add docs/media/hero.gif -->
<img src="docs/media/hero.gif" alt="A drum groove on the 3D stage with dancers behind it" width="640">

*Built for Kiroween 2026 (Resurrection). Every instrument name, tuning, lesson and costume is marked **TBC** until Ugandan musicians review it.*

</div>

---

## Contents
- [What is it?](#what-is-it) (everyone)
- [Try it in 30 seconds](#try-it-in-30-seconds) (everyone)
- [What you can do](#what-you-can-do) (everyone)
- [Screenshots and clips](#screenshots-and-clips)
- [Respect and honesty](#respect-and-honesty)
- [For developers](#for-developers): [run it](#run-it-locally) · [how it works](#how-it-works) · [layout](#project-layout) · [tests](#tests-and-checks) · [performance](#performance) · [built with Kiro](#built-with-kiro)
- [Roadmap](#roadmap) · [Credits](#credits-and-licence)

---

## What is it?
Traditional Ugandan instruments are hard to reach if you have no instrument and no teacher. A phone is a cheaper place to start. **Omubala Studio** is a web app you can install on your phone. It lets anyone play eight traditional instruments, follow slow lessons, record what they play and share it, even with no internet.

It was made for two kinds of people:
- **A music teacher with no instruments and 50 students.** One phone each is enough to practise.
- **A young beatmaker** who wants local sounds to build music from.

There are no accounts, no ads and no tracking. Nothing you play or record leaves your device.

## Try it in 30 seconds
1. Open the **[live app](LIVE_URL_HERE)** on your phone (Chrome or Safari) or laptop.
2. Tap **Tap to start**.
3. Tap an instrument at the top (up to three can be active), then tap the instruments on the stage. On a keyboard, each instrument shows its keys, so both hands can play.
4. To keep it, choose **Add to Home Screen** or **Install**. After the first load it works with no connection.

<!-- PLACEHOLDER: phone screenshot. Add docs/media/screenshot-stage-phone.png -->
<p align="center"><img src="docs/media/screenshot-stage-phone.png" alt="The 3D stage on a phone, with three instruments and dancers" width="280"></p>

## What you can do

| | |
|---|---|
| **Play eight instruments** | Drums (engoma, engalabi), xylophone (amadinda, embaire), flute (endere), adungu (arched harp), akogo (thumb piano), enkwanzi (panpipe), ensaasi (gourd shaker), endingidi (one-string bowed fiddle). Multi-touch on a phone, mouse on a laptop, two hands on a keyboard. |
| **Play together** | Up to three instruments at once. Inactive ones turn grayscale so you can see what is on. |
| **Watch the dancers** | Optional 3D dancers move to the tempo and energy of your playing. They walk, pause, turn round and swing their layered outfits and waist attire. On by default on laptops, off by default on phones; one tap in Settings. |
| **Hear a chorus** | Wordless background singers answer your drum groove. They are synthesised and off by default: turn them on in Settings. |
| **Arrange the stage** | Settings, then Layout, then Arrange. Drag instruments and dancers, turn them, look around and zoom, by touch or mouse. |
| **Learn** | 15 short lessons, a starter and a longer practice one for every instrument. They start at Very slow, glow the next note on the real instrument and only that instrument's keys play. |
| **Record and replay** | Record a take and watch the instruments play it back. Pause, stop, then Download (the file name has the date and time) or Share. |
| **Make loops** | Count-in, up to 8 layers, mute, delete, quantize, export. |
| **Work offline** | Install it once and it runs on an aeroplane. Every sound is made on the phone, with no audio files to download. |
| **Run on modest phones** | The stage lowers its own detail on weaker phones, battery saver or slow frames, and switches to a simple 2D view if it still cannot keep up. On narrow screens the buttons are icons. |

## Screenshots and clips

<!-- PLACEHOLDERS: add each file to docs/media (see docs/media/README.md for what to capture). -->
| | |
|---|---|
| ![Desktop stage](docs/media/screenshot-stage-desktop.png)<br>**Stage on a laptop** | ![Instrument picker](docs/media/screenshot-picker.png)<br>**Active instruments in colour, others in grayscale** |
| ![Two hands](docs/media/gif-two-hands.gif)<br>**Two-hand keyboard play** | ![Arrange](docs/media/gif-arrange.gif)<br>**Arrange instruments and dancers** |
| ![Dancers](docs/media/gif-dancers.gif)<br>**Dancers walk, pause and turn** | ![Learn](docs/media/gif-learn.gif)<br>**A slow lesson on the real instrument** |
| ![Record and loop](docs/media/gif-record-loop.gif)<br>**Record, replay and loop** | ![About](docs/media/screenshot-about.png)<br>**About: credits and the TBC list** |

<!-- PLACEHOLDER: full demo. Add docs/media/demo-thumbnail.png and put the YouTube link in place of DEMO_VIDEO_URL_HERE. -->
[![Watch the demo](docs/media/demo-thumbnail.png)](DEMO_VIDEO_URL_HERE)

## Respect and honesty
This is a tribute, not an authority. Please read this part.
- **Everything cultural is TBC (to be confirmed).** Instrument names and spellings, tunings, rhythms, lesson patterns, costume shapes and colours, the dance movements and every Luganda label have **not** been checked by a Ugandan musician, dancer or cultural institution. The About screen lists them. The lessons are practice exercises, not recorded repertoire.
- **The dancers are not claimed to be a traditional dance.** Words like Baakisimba and Muwogola describe a pace blend only.
- **No recordings, no lyrics.** All sound is made in the browser. The background singers are sound design and not a traditional song.
- **No consultant is named** until one confirms in writing. If you are a Ugandan musician, dancer or teacher and would like to review or correct something, please open an issue. We will credit you only with your consent.
- **Privacy:** no accounts, no analytics, nothing leaves the device.

---

# For developers

## Run it locally
You need Node.js 20 or newer.
```bash
git clone https://github.com/drkNsubuga/omubala-studio.git
cd omubala-studio
npm install
npm run dev            # dev server (Vite) at http://localhost:5173
```
| Command | What it does |
|---|---|
| `npm run test` | All unit and property tests (Vitest and fast-check) |
| `npm run build` | Production build and PWA service worker |
| `npm run check-budget` | Fails if a bundle, the precache or the dancer files are over budget (run after a build) |
| `node scripts/check-a11y.mjs` | Accessibility checks on the Svelte files |
| `node scripts/validate-data.mjs` | Validates tunings and lessons and lists the TBC items |
| `npm run build:dancers` | Rebuilds the dancer models from the CC0 sources (`scripts/fetch-dancer-sources.ts` first) |

To publish under a sub-path (for example GitHub Pages) set `BASE_PATH=/omubala-studio/` before `npm run build`.

## How it works
```mermaid
flowchart LR
  A[Touch, mouse, keyboard] --> B[App.svelte]
  B --> C[Sound engine<br/>Web Audio, 16 voices]
  B --> D[Session<br/>take, loop, transport]
  D --> E[Scheduler<br/>100 ms lookahead]
  E --> C
  C --> F[Groove analysis<br/>tempo, intensity]
  F --> G[3D Stage three.js<br/>instruments, dancers]
  F --> H[Background chorus]
  B --> G
  I[Quality profile<br/>device, saver, slow frames] --> G
```
- **Sound.** Every voice is synthesised with the Web Audio API: modal drums, bar xylophone, plucked strings, held pipes, a bowed string, a seed shaker and a chorus. No audio files. A voice pool caps playback at 16 voices.
- **Stage.** A lazy-loaded three.js scene. Instruments are built in code (no model files). The two dancer models and their clips are CC0 files (about 690 KB). Outfits, folds, raffia and pelt are code-built geometry that swings on damped springs.
- **Dance.** `stage/dance-motion.ts` turns tempo and intensity into joint rotations on top of an idle clip. `stage/dance-walk.ts` gives walking, pauses and turns. `stage/cloth-sway.ts` swings the cloth.
- **Takes and loops.** `session.ts` records note events (not audio), replays them through the same engine and schedules loop layers ahead of time on the audio clock.
- **Quality.** `stage/quality.ts` picks low, mid or high from the device tier, pixel ratio, battery saver and Save-Data, and steps down when frames are slow.
- **Style.** Logic lives in `src/lib` as small pure modules. Svelte components stay thin. Tests sit beside the module they test.

## Project layout
```
src/
  App.svelte               shell, picker, modes, wiring
  lib/
    audio/                 engine, voice pool, scheduler, replay sink, synth/*
    stage/                 scene, dancers, garments, dance motion, cloth, quality, layout, arrange, builders/*
    views/                 Stage3D, Learn, RecordBar, SettingsDrawer, About, InstrumentPicker ...
    lessons/               lesson engine (parse, grade, score)
    session.ts take.ts transport.ts looper.ts loop-store.ts   recording, replay, loops
    picker.ts keymap.ts key-router.ts settings.ts groove.ts view-mode.ts i18n.ts
data/                      tunings.json, drums.json, dancers.json, i18n.json, about.json, lessons/*.json
scripts/                   budget check, accessibility check, data validation, dancer build
docs/                      performance, instrument notes, Kiro usage, future work, demo script, Devpost draft, media/
.kiro/                     spec (requirements, design, tasks), steering, hooks, agent
```
Note: the spec folder and the `omuziki.*` storage keys keep the project's earlier name so saved settings are not lost.

## Tests and checks
- **468 tests in 155 files**, including 90 numbered correctness properties written as property-based tests with fast-check (100 runs each). They cover the voice limit, timing windows, lesson parsing, camera framing, arrange layout, takes, the loop scheduler, joint limits, walking and turning, cloth swing, quality scaling and more.
- Tests use fake audio and a fake DOM. They do **not** replace trying the app on a real phone. Several bugs only showed up in a browser (see [`docs/kiro-usage.md`](docs/kiro-usage.md)).
- Hooks run tests, data checks, accessibility checks and the budget check when files are saved (`.kiro/hooks/`).

## Performance
| Measure | Now | Limit |
|---|---|---|
| Shell JS (gzip) | 67.9 KB | 150 KB |
| 3D Stage chunk (gzip) | 235.0 KB | 250 KB |
| Precache | about 1.8 MB | 5 MB |
| Dancer files | 691 KB | 3 MB |
| Input to sound, first paint, frame time | **not yet measured on a phone** | 50 ms, 2 s, 16.7 ms median |

How to measure each one is in [`docs/performance.md`](docs/performance.md), with the quality table and the tuning steps.

## Built with Kiro
This project was built spec-first with Kiro: a spec (`requirements.md`, `design.md`, `tasks.md`), steering files that keep the cultural rules in every session, six agent hooks (tests, data, accessibility, budget, docs, Devpost sync), a custom cultural-data reviewer agent, the Devpost MCP server, and property-based tests. What worked and what did not, including bugs found, is in [`docs/kiro-usage.md`](docs/kiro-usage.md).

## Roadmap
Not built yet: endongo, ennanga, sekitulege, endege, agwara and amakondeere; ensemble play across two devices; recorded samples (only with written consent and a revenue-share agreement); review by Ugandan musicians. Full list: [`docs/future-work.md`](docs/future-work.md). Non-goals for now: accounts, a backend, payments, multiplayer.

## Credits and licence
- Instruments, tradition: the Baganda and other Ugandan communities whose instruments inspired this. Credit and the TBC list are on the About screen.
- Dancer models and animations: [Quaternius](https://quaternius.com) (Universal Base Characters and Universal Animation Library), CC0. Outfits are built in code for this project.
- Contributing: [CONTRIBUTING.md](CONTRIBUTING.md), [Code of Conduct](CODE_OF_CONDUCT.md), [Security](SECURITY.md).
- Code: [MIT](LICENSE), copyright 2026 Nsubuga Derrick.
- More: [`CHANGELOG.md`](CHANGELOG.md), and [`docs/`](docs/) for instrument notes, performance, the demo script and the Devpost draft.
