# Omubala Studio

Omubala Studio is an offline-first web app (installable PWA) for playing and learning traditional Ugandan instruments in the browser. Sounds are synthesised with the Web Audio API, so the core instruments need no audio files.

Built with TypeScript (strict), Svelte 5, Vite, and `vite-plugin-pwa`.

## Instruments
Eight playable instruments, each with a 3D model built in code and a synthesised voice:
- Drums (engoma, engalabi)
- Xylophone (amadinda, embaire)
- Flute (endere)
- Adungu (arched harp)
- Akogo (thumb piano)
- Enkwanzi (panpipe)
- Ensaasi (gourd shaker)
- Endingidi (one-string bowed tube fiddle)

Other instruments (endongo, ennanga, sekitulege, endege, agwara/amakondeere) are future work and are listed on the About screen only.

## What you can do
- Play up to 3 instruments at once, by touch, mouse or keyboard (two hands). Instruments that are not active are shown in grayscale.
- Arrange the instruments and dancers on the stage (Settings, Layout, Arrange): drag, rotate, orbit and zoom, with touch or mouse.
- Watch animated 3D dancers (optional) dance to the groove you play: turning, walking, pausing, with swinging waist attire. Background singers answer the drums.
- Learn: 15 lessons across the eight instruments, with a speed choice (starting slow), an instrument filter, and only the lesson instrument's keys active.
- Record a take and replay it (the instruments play it back), pause, stop, share or download. Build a loop with a count-in, up to 8 layers, mute, delete and export.
## Offline use

The app is a PWA. After the first load, the service worker serves the app from its precache without a network connection.

## Commands

```
npm install
npm run dev      # start the dev server
npm run test     # run unit and property tests (vitest --run)
npm run build    # production build
npm run check-budget   # bundle size limits after a build
```

## Measured
Shell JS 56.9 KB gzip (limit 150), 3D Stage chunk 229.5 KB gzip (limit 250), precache 1780.5 KB (limit 5120), dancer assets 691.4 KB (limit 3072). 115 test files and 351 tests pass, with 86 numbered properties (property-based tests with fast-check). All tests use fake audio and a fake DOM: the app has **not** yet been measured on a real phone. Details and how to measure are in [`docs/performance.md`](docs/performance.md).
## Data notice (TBC)

Instrument names, tunings, sizes, lesson patterns, and Luganda labels are marked **TBC** (to be confirmed). They have not been validated by cultural reviewers and must not be read as authoritative.

## Documentation

See [`docs/`](docs/) for the demo script, submission notes, and Kiro workflow.

## License

[MIT](LICENSE)
