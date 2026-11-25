# Omuziki Studio

Omuziki Studio is an offline-first web app (installable PWA) for playing and learning traditional Ugandan instruments in the browser. Sounds are synthesised with the Web Audio API, so the core instruments need no audio files.

Built with TypeScript (strict), Svelte 5, Vite, and `vite-plugin-pwa`.

## Instruments

Six core instruments:

- Drums (engoma, engalabi)
- Xylophone (amadinda, embaire)
- Flute (endere)
- Adungu
- Akogo
- Enkwanzi

Other instruments (endongo, endingidi, ennanga, sekitulege, ensaasi/endege, agwara/amakondeere) are future work and are listed on the About screen only.

## Offline use

The app is a PWA. After the first load, the service worker serves the app from its precache without a network connection.

## Commands

```
npm install
npm run dev      # start the dev server
npm run test     # run unit and property tests (vitest --run)
npm run build    # production build
```

## Measured
Initial shell JS 30.5 KB gzip (budget 150 KB). 30 test files and 60 tests pass, including 23 property tests (`*.pNN.test.ts`). Details in [`docs/performance.md`](docs/performance.md).

## Data notice (TBC)

Instrument names, tunings, sizes, lesson patterns, and Luganda labels are marked **TBC** (to be confirmed). They have not been validated by cultural reviewers and must not be read as authoritative.

## Documentation

See [`docs/`](docs/) for the demo script, submission notes, and Kiro workflow.

## License

[MIT](LICENSE)
