# Performance record

Budgets come from `.kiro/steering/tech.md`. Reference_Device: mid-range Android phone (2021-2022, Snapdragon 6-series, 4 GB RAM), Chrome for Android, 60 Hz.

Bundle numbers were measured with `npm run build && npm run check-budget` (Vite 8, vite-plugin-pwa 2.0.0). Device numbers have not been measured yet. The 3D Stage is three.js with procedural instrument models and dancers.

| Metric | Budget | Measured | How measured | Status | Req |
|---|---|---|---|---|---|
| Initial 2D shell JS (gzip) | ≤ 150 KB | 67.9 KB | `npm run check-budget` | Pass | 1.1 |
| 3D Stage lazy chunk (gzip) | ≤ 250 KB | 235.0 KB (summed: dancers, GLTFLoader, meshopt decoder, scene, SkeletonUtils, Stage3D, three.module) | `npm run check-budget` | Pass | 1.1, 17.12 |
| Total precached assets | ≤ 5 MB | 1838.1 KB (28 entries) | `npm run check-budget`; Workbox build output | Pass | 6.1, 6.3 |
| Dancer assets (3 `.glb`, raw bytes) | ≤ 3 MB | 691.4 KB | `npm run check-budget` | Pass | 16.5, 17.12 |
| Stage frame time with dancers, median | ≤ 16.7 ms | not yet measured | See method 6 | Pending | 17.11 |
| Stage frame time with dancers, 95th percentile | ≤ 33.3 ms | not yet measured | See method 6 | Pending | 17.11 |
| Battery-saver 30 fps cap | Stage drops to 30 fps | not yet measured | See method 7 | Pending | 17.5 |
| Dancer load time (Reference_Device) | no budget set | not yet measured | See method 8 | Pending | 17.12 |
| 2D shell first paint on Reference_Device | ≤ 2000 ms | not yet measured | See method 1 | Pending | 1.1 |
| Instrument switch (Stage re-render) | ≤ 300 ms | not yet measured | See method 2 | Pending | 1.4 |
| Active_Set change time (all active instruments drawn) | ≤ 300 ms | not yet measured | See method 5 | Pending | 12.3 |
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

### 5. Active_Set change (Req 12.3)
1. With remote debugging attached, start a Performance recording.
2. Tap an entry in the Instrument_Picker to add or remove it from the Active_Set, then stop recording once every active instrument is drawn.
3. Measure from the tap to the next frame with all instruments drawn. Repeat for 1, 2 and 3 active instruments and report the worst value. Pass if ≤ 300 ms.

### 6. Frame time with dancers (Req 17.11)
1. With remote debugging attached, open the Stage with dancers visible and play continuously for 30 s.
2. Record a Performance trace and export the frame durations (or sample `requestAnimationFrame` deltas over 1800 frames).
3. Report the median and the 95th percentile. Pass if median ≤ 16.7 ms and p95 ≤ 33.3 ms.

### 7. Battery-saver 30 fps cap (Req 17.5)
1. Enable Android battery saver, reload the Stage, and sample `requestAnimationFrame` deltas for 10 s.
2. Pass if the mean frame interval is about 33 ms (30 fps) and does not fall back to 60 fps.

### 8. Dancer load time (Req 17.12)
1. Clear site data, open the Stage, and record from the Stage request to the first frame with dancers drawn (`performance.mark` around the lazy import and `.glb` loads, or the Network panel timeline).
2. Repeat 5 times and report the median. Repeat once with the service worker cache warm.

## Known limits
Dense instruments (many keys, strings or pipes) have a hit area limit. When the pitch between neighbouring targets is under 44 px, the hit width equals the pitch, so targets are narrower than the 44 px touch guideline (Req 15.18).

## Not yet tested in a browser
The dancers, garments and the three.js Stage have not been run in a browser yet. First step is a smoke test on a laptop and on a phone: check that the WebGL Stage renders, that the dancers animate, and that the fallback to the 2D view works. Do the timing methods above only after that passes.

## Reproducing the bundle numbers
```
npm run build
npm run check-budget
```
`scripts/check-budget.ts` exits non-zero and names the bundle if a JS or precache limit is exceeded (Req 6.3). The 3D Stage figure is the sum of all lazy chunks. The script excludes the `registerSW`, `sw` and `workbox` helper files from that sum.

## Iterations 4 and 5: layout, arrange, takes and loops
Bundle sizes now (`npm run build`, `npm run check-budget`): shell JS 67.9 KB gzip of 150, 3D Stage 235.0 KB of 250, precache 1838.1 KB of 5120, dancer assets 691.4 KB of 3072. The 3D chunk grew from 221.2 KB as the dancers gained cloth, folds, a raffia skirt and a goat pelt.

Not yet measured, to do by hand on the Reference_Device and a laptop:
| Check | Method | Result |
|---|---|---|
| No page scroll at 465 x 850, 360 x 640, 320 x 568, with the More overlay open | Open Play mode with three instruments, open More, check `document.scrollingElement.scrollHeight <= innerHeight` | not yet measured |
| Loop drift over 2 minutes | Record one Layer with a click at the beat, play 2 minutes, compare the scheduled start times against the beat grid in a trace | not yet measured |
| Scheduler tick cost | Performance trace of the 25 ms timer during playback | not yet measured |
| Frame time during a Take replay | Same method as check 6 while a Take replays | not yet measured |
| Arrange drag on a phone | Drag, twist and orbit with three instruments, note any stutter | not yet measured |

## Added since: measure these on the phone
| Check | Method | Result |
|---|---|---|
| Frame time with four dancers, pleated skirts, raffia and pelt | Same method as check 6. About 4,700 triangles per dancer, vertices of the skirt, raffia and pelt are rewritten every frame. If the median is over 16.7 ms, lower the fold detail or the strand count first. | not yet measured |
| Dancer turning, walking and pauses | Watch 2 minutes: they should turn, stay turned, and come back, and never overlap an instrument. | not yet checked |
| Shaker, endingidi and chorus sound | Listen on phone speaker and headphones. Check the shaker is audible and not harsh, the endingidi is not buzzy, the chorus is not muddy. | not yet checked |
| Lessons at "Very slow" | A new player should be able to hit Starter lessons without a miss streak. Try with two people. | not yet checked |

## Device-based quality scaling
One pure module, `src/lib/stage/quality.ts`, turns the device tier (cores, memory, WebGL2, from `view-mode.ts`), the device pixel ratio, battery saver, the browser's Save-Data flag and measured slowness into a quality level (low, mid or high). The same profile is used everywhere, so there is one place to tune:

| Setting | low | mid | high |
|---|---|---|---|
| Highest pixel ratio | 1 | 1.5 | 2 |
| Pixel budget (width x height x ratio squared) | 0.6 MP | 1.1 MP | 2.6 MP |
| Shadows (map size) | off | on (256) | on (512) |
| Most dancers shown (lead pair first) | 2 | 2 | 4 |
| Skirt fold detail (segments, ring density) | 16, 0.55 | 24, 0.75 | 36, 1 |
| Raffia strands and pelt hair kept | 35% and 30% | 60% | 100% |
| Cloth vertices rewritten | every 3rd frame | every 2nd | every frame |
| Sparks per hit | 50% | 70% | 100% |

- A low-tier device (4 cores or fewer, no WebGL2, or under 4 GB) still gets the lightweight 2D view as before. The low profile applies to a 3D session that was stepped down.
- Battery saver and Save-Data each step the level down once. If the Stage measures an average frame time over 24 ms it steps down once more and stays there, in addition to the existing 30 fps cap.
- The pixel ratio is recalculated whenever the canvas is resized or rotated, so a big tablet does not draw millions of extra pixels.
- Page-level phone settings added: `viewport-fit=cover`, no double-tap zoom or pull-to-refresh, no tap flash, safe-area padding, steady text size.
- Not yet measured: frame time on real low, mid and high phones. Check the profile table against the real numbers and change the one value that is wrong. Property 88 checks that cost never grows from low to high and that saver or slow only lower it. Property 89 checks the pixel ratio stays between 0.75 and the device ratio and inside the budget.

## Last-resort switch to the 2D view, and phone defaults
- `shouldFallBack` in `stage/quality.ts`: only at the low level, after 90 frames of continuous running and 3 s after the last quality change, when the average frame is over 1.6 times the frame budget of the cap (about 19 fps at a 30 fps cap). Then the Stage asks the app once to switch to the 2D view for the session.
- Phones start with the dancers off (`defaultSettingsFor` in `settings.ts`, `detectPhone` in `view-mode.ts`). Background singers start off everywhere. Both are one tap in Settings.
- Extra cost cuts by level: frame cap 30 at low; cloth lighting fixed at mid and low; voices 8, 12, 16; chorus 2, 3, 5.
- Still to check on a real phone: does the 2D switch ever fire on a mid-range phone with dancers on? It should not.
