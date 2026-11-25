# Performance record

Budgets come from `.kiro/steering/tech.md`. Reference_Device: mid-range Android phone (2021-2022, Snapdragon 6-series, 4 GB RAM), Chrome for Android, 60 Hz.

Bundle numbers were measured with `npm run build && npm run check-budget` (Vite 8, vite-plugin-pwa 2.0.0). Device numbers have not been measured yet.

| Metric | Budget | Measured | How measured | Status | Req |
|---|---|---|---|---|---|
| Initial 2D shell JS (gzip) | ≤ 150 KB | 30.5 KB (`index-*.js`, 85.3 KB raw) | `npm run check-budget` | Pass | 1.1 |
| 3D Stage lazy chunk (gzip) | ≤ 250 KB | 1.0 KB (`Stage3D-*.js`) | `npm run check-budget` | Pass | 1.1 |
| Total precached assets | ≤ 5 MB | 129.3 KB (18 entries) | `npm run check-budget`; Workbox build output | Pass | 6.1, 6.3 |
| 2D shell first paint on Reference_Device | ≤ 2000 ms | not yet measured | See method 1 | Pending | 1.1 |
| Instrument switch (Stage re-render) | ≤ 300 ms | not yet measured | See method 2 | Pending | 1.4 |
| Input-to-sound latency on Reference_Device | ≤ 50 ms | not yet measured | See method 3 | Pending | 3.2 |
| Offline use after first load | App loads and plays with network off | not yet measured | See method 4 | Pending | 6.1 |

## Measurement methods (Reference_Device)

### 1. First paint (Req 1.1)
1. Deploy a production build (or run `npm run build && npm run preview -- --host`) and open the URL on the phone.
2. On a desktop, enable USB debugging on the phone and open `chrome://inspect#devices`, then inspect the page.
3. In the Performance panel, do not enable CPU throttling, since the real device is the test. Use "Start profiling and reload page".
4. Clear site data first (cold load, no service worker). Record First Contentful Paint from the Timings track. Repeat 5 times and report the median.
5. Pass if the median is ≤ 2000 ms.

### 2. Instrument switch (Req 1.4)
1. With remote debugging attached, start a Performance recording.
2. Tap an instrument in the Instrument_Picker, then stop recording once the new Stage is drawn.
3. Measure from the tap's `pointerup` event to the next frame showing the new instrument. Alternatively, add `performance.mark` calls around the switch and read them with `performance.measure`.
4. Repeat for all six instruments, 3 times each. Report the worst value. Pass if ≤ 300 ms.

### 3. Input-to-sound latency (Req 3.2)
1. Read `audioContext.baseLatency` and `audioContext.outputLatency` in the remote console. These give the audio pipeline's share only.
2. For the full figure, use a second phone (240 fps slow-motion video) or an audio editor: record the touch and the speaker sound in one clip, with the finger tap audible on the screen glass.
3. Count frames or waveform distance between the tap contact and the sound onset, for 10 taps. Report the median and the worst case.
4. Pass if the median is ≤ 50 ms. If it fails, note the `baseLatency + outputLatency` share and check whether the Bluetooth output path is the cause (test with wired or the phone speaker).

### 4. Offline check (Req 6.1)
1. Load the deployed app once on the phone with network on, and wait for the service worker to activate (DevTools > Application > Service Workers).
2. Turn on airplane mode, fully close and reopen the installed PWA.
3. Confirm the shell loads, an instrument plays, Learn Mode opens a lesson, and recording works.
4. Pass if all four work with no network request failures that block use.

## Reproducing the bundle numbers
```
npm run build
npm run check-budget
```
`scripts/check-budget.ts` exits non-zero and names the bundle if a JS or precache limit is exceeded (Req 6.3). Note that it also lists `registerSW.js` (0.1 KB) under the Stage chunk check, which is harmless.
