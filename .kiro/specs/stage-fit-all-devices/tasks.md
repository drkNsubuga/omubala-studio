# Implementation Plan: Stage fit on all devices

## Overview

Language: TypeScript (strict), plus one Node ESM script. Add pure functions to `src/lib/stage/frame.ts` (`dancerGapForAspect`, `dancerExtentPoints`, `fitCameraToPoints`), give `placeDancers` a `gap` parameter, replace the iterative search in `refit()` with one `fitCameraToPoints` call, then add the Playwright screenshot script and run it.

Test command (low RAM): `node node_modules/vitest/vitest.mjs --run --maxWorkers=1`. Property tests use fast-check with `numRuns >= 100`, are named `<module>.pNN.test.ts`, and carry the tag `Feature: stage-fit-all-devices, Property N: <title>`. `frame.ts` must not import three.js. If importing `WALK_RADIUS` / `DANCER_RADIUS` / `DEFAULT_CHARACTER_HEIGHT` into `frame.ts` creates an import cycle, move the constants or import from the module that does not import `frame.ts`.

## Tasks

- [x] 1. Gap function
  - [x] 1.1 Add `dancerGapForAspect` and constants to `src/lib/stage/frame.ts`
    - Export `GAP_MIN_ASPECT` 0.6, `GAP_MAX_ASPECT` 2.2, `GAP_MAX` 3, `GAP_MIN` 1.5.
    - Linear ramp, clamped; non-finite or non-positive aspect uses aspect 1.
    - Add the doc comment explaining the Gap_Range and the aspect direction, with a `// TODO(cultural-review)` note that the metres are TBC.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 5.3, 5.4, 5.5_

  - [x] 1.2 Unit tests for the gap function in `src/lib/stage/frame.test.ts`
    - Cover aspect 0.4, 1.0, 3.0, `NaN`, `Infinity`, 0 and -1.
    - _Requirements: 3.1_

  - [x] 1.3 Write property test for gap range
    - File `frame.p58.test.ts`. **Property 58: Gap_Function totality and range**
    - **Validates: Requirements 1.1, 1.2, 3.2**

  - [x] 1.4 Write property test for gap fallback
    - File `frame.p59.test.ts`. **Property 59: Gap_Function fallback for invalid aspect**
    - **Validates: Requirements 1.3**

  - [x] 1.5 Write property test for gap monotonicity
    - File `frame.p60.test.ts`. **Property 60: Gap_Function is monotonic non-increasing in aspect**
    - **Validates: Requirements 1.4, 3.3**

- [x] 2. Dancer placement uses the gap
  - [x] 2.1 Add `gap` parameter to `placeDancers` in `src/lib/stage/dancers.ts`
    - Third parameter `gap: number = BACK_GAP`; replace `BACK_GAP` in the front-row z computation with `gap`.
    - Keep `BACK_GAP`, `ROW_GAP` and `DANCER_RADIUS` exported and unchanged.
    - _Requirements: 1.6, 1.8_

  - [x] 2.2 Unit test `placeDancers` with an explicit gap in `src/lib/stage/dancers.test.ts`
    - Gap 2 and gap 3 move the first row by the difference; row spacing and separation are unchanged.
    - _Requirements: 1.6, 1.8_

- [x] 3. Dancer extent and closed-form camera fit
  - [x] 3.1 Add `HEAD_MARGIN` and `dancerExtentPoints` to `src/lib/stage/frame.ts`
    - `HEAD_MARGIN = 0.15` with a `// TODO(cultural-review)` TBC note.
    - Per home: 4 floor corners at `WALK_RADIUS + DANCER_RADIUS`, plus one head point at `DEFAULT_CHARACTER_HEIGHT + HEAD_MARGIN`. Read constants from their modules, do not redefine.
    - _Requirements: 2.4, 2.5, 2.6, 3.6_

  - [-] 3.2 Tests for the dancer extent
    - Unit test in `frame.test.ts` that extent height equals 1.72 + 0.15 and radius equals `WALK_RADIUS + DANCER_RADIUS`, read from exports.
    - File `frame.p65.test.ts`. **Property 65: Dancer_Extent matches the exported constants**
    - **Validates: Requirements 2.4, 3.6**

  - [x] 3.3 Add `fitCameraToPoints` and make `fitCameraToBox` a wrapper in `src/lib/stage/frame.ts`
    - Same closed-form per-point distance solve as today, over any point list; target is the bounding-box centre; empty list falls back to the origin.
    - `fitCameraToBox` expands its (validated) box to 8 corners and delegates.
    - _Requirements: 2.1, 2.2, 2.3, 2.9, 2.11, 5.5_

  - [-] 3.4 Write property test for point containment
    - File `frame.p61.test.ts`. **Property 61: fitCameraToPoints contains every point**
    - **Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6**

  - [-] 3.5 Write property test for determinism
    - File `frame.p62.test.ts`. **Property 62: fitCameraToPoints is deterministic**
    - **Validates: Requirements 2.1, 3.5**

  - [-] 3.6 Write property test for box wrapper equivalence
    - File `frame.p63.test.ts`. **Property 63: fitCameraToBox equals fitCameraToPoints over its corners**
    - **Validates: Requirements 2.1, 2.11**

  - [-] 3.7 Write property test for the full-scene fit
    - File `frame.p64.test.ts`. **Property 64: Full-scene fit keeps instruments and dancers in frame**
    - Compose three.js-free pieces: boxes within the Arrange limits of `layout.ts`/`arrange.ts`, every dancer count and mode from settings, a random subset of dancers moved to positions within `DANCER_LIMIT` (replacing their slot homes), `placeDancers(..., dancerGapForAspect(aspect))`, `dancerExtentPoints`, `fitCameraToPoints`, `projectToNdc`. Aspect 0.4 to 3.0.
    - **Validates: Requirements 1.6, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 3.4**

  - [ ]* 3.8 Write property test for instruments-only framing
    - File `frame.p66.test.ts`. **Property 66: Instruments-alone fit matches the pre-existing framing within 5%**
    - Compare against a copy of the old `fitCameraToBox` distance formula kept inside the test.
    - **Validates: Requirements 2.9, 2.11**

- [~] 4. Checkpoint - Ensure all tests pass
  - Run `node node_modules/vitest/vitest.mjs --run --maxWorkers=1`. Ask the user if questions arise.

- [x] 5. Wire the Stage
  - [-] 5.1 Add the render signal in `src/lib/stage/scene.ts`
    - After the first successful `renderer.render(scene, camera)`, set `canvas.dataset.rendered = 'true'`. No other behaviour change.
    - _Requirements: 4.7_

  - [~] 5.2 Replace the iterative search in `refit()` in `src/lib/stage/scene.ts`
    - Keep the instruments-only `fitCameraToBox` call at the top of `refit()`; compute `gap = dancerGapForAspect(camera.aspect)` once after it. Change `dancerArea(frontZ)` to `dancerArea(frontZ, gap)` (use `frontZ - gap`, not `BACK_GAP`), so the area comes from the instruments-only frame and never from the previous final frame.
    - Pass `gap` to every `placeDancers` call, including the one inside `createDancers`/`dancers.setSettings` (add it to the `area` object) and add it to the `dancerKey` string.
    - Pass slot homes from `dancers.positions()` (home incl. Arrange moves, not `holder.position`) to `dancerExtentPoints`; add a comment saying so.
    - Call `refit()` in `commitDancers()` so a dragged dancer is re-fitted.
    - Add a local `boxCorners(bb)` helper returning the 8 corners of the `Box3`.
    - When dancers are on and loaded, call `fitCameraToPoints([...boxCorners(bb), ...dancerExtentPoints(homes)], camera.aspect, CAMERA_FOV_DEG, view.pitch, FRAME_FILL)`, then `updateCamera()`, then the existing fog update.
    - Delete the 14x16 search loop and the 4-corner `inst` list. Keep the instruments-only path (dancers off, loading or failed) on `fitCameraToBox`.
    - Make sure a change of aspect, instruments, placements, dancer count or mode reaches `refit()` (existing resize and settings hooks), and that Reduced_Motion uses the same path.
    - Run `get_diagnostics` on `scene.ts` and the existing stage tests.
    - _Requirements: 1.6, 1.7, 2.7, 2.8, 2.9, 2.10, 5.2, 5.6_

- [x] 6. Screenshot script
  - [x] 6.1 Add Playwright as a dev dependency
    - Run `npm install --save-dev playwright` (devDependencies only), then `npx playwright install chromium`.
    - Check `package.json` lists it under `devDependencies` and nothing under `src/` imports it.
    - _Requirements: 4.10_

  - [~] 6.2 Write `scripts/screenshot.mjs`
    - Assumes `dist` exists. Spawn `vite preview --strictPort` on a fixed local port, wait until it responds, launch one Chromium with `--use-gl=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --disable-gpu-sandbox`.
    - Reuse one page; for 360x740, 740x360, 768x1024, 1280x800, 2560x1080 in sequence: set viewport, load or resize, wait for `canvas.dataset.rendered === 'true'` (30 s timeout), save `docs/screenshots/stage-<w>x<h>.png`.
    - On timeout, log the viewport and set a non-zero exit code. Always kill the preview server and close the browser in `finally`. Block requests to any host except the local preview origin.
    - Add an npm script `screenshots` that runs it.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9_

  - [~] 6.3 Build, run the script and inspect the screenshots
    - Run `npm run build`, then `npm run screenshots` (long-running, use a generous timeout).
    - Open each of the 5 PNGs in `docs/screenshots/` and check that every instrument and every dancer (heads and feet) is fully in the picture, with only overlay UI allowed to cover the edges.
    - If anything is off screen, adjust the framing (for example `GAP_*` values, `HEAD_MARGIN`, `FRAME_FILL` use, or the point set in `refit()`), rebuild, re-run and re-inspect until all five are correct. If a canvas does not render, fix the script or flags and report the cause.
    - _Requirements: 2.2, 4.3, 4.6, 4.7_

- [x] 7. Final checks
  - [~] 7.1 Budget and full test run
    - Run `npm run build` and `scripts/check-budget.ts` (shell <= 150 KB gzip, 3D chunk <= 250 KB gzip), then `node node_modules/vitest/vitest.mjs --run --maxWorkers=1`.
    - _Requirements: 3.8, 5.1_

  - [~] 7.2 Checkpoint - Ensure all tests pass
    - Ensure all tests pass, ask the user if questions arise.

## Notes

- Only task 3.8 (the 5 % instruments-only property test) is optional. Required tests come from Requirement 3.
- Each task references the requirement clauses it satisfies.
- Property numbers 58 to 66 continue from the existing `p57` tests.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "6.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4", "1.5", "2.2", "3.1"] },
    { "id": 2, "tasks": ["3.2", "3.3"] },
    { "id": 3, "tasks": ["3.4", "3.5", "3.6", "3.7", "3.8", "5.1"] },
    { "id": 4, "tasks": ["5.2"] },
    { "id": 5, "tasks": ["6.2"] },
    { "id": 6, "tasks": ["6.3"] },
    { "id": 7, "tasks": ["7.1"] }
  ]
}
```
