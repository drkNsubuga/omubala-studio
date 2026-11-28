# Design Document

## Overview

`refit()` in `src/lib/stage/scene.ts` currently frames the instruments with the closed-form `fitCameraToBox`, then — only when dancers are visible — runs an up-to-14-step, up-to-16-substep iterative search (`for (let i = 0; i < 14; i++) { for (let k = 0; k <= 15; k++) { ... } }`) that nudges the aim point up/back and dollies out in 8 % steps until two hard-coded point sets (`DANCER_FRAME_HEIGHT = 1.85` at each dancer's `(x, z)`, plus four instrument-box corners) land inside a fixed `±0.96 / ±0.94` NDC box. This search:

- ignores the dancer's `WALK_RADIUS` wander and the body's `DANCER_RADIUS` footprint (it only checks the home point and one head height),
- ignores Arrange rotations (it rebuilds only 4 of the box's 8 corners, assuming an axis-aligned, un-rotated instrument footprint),
- has no proof of termination or correctness for extreme aspects (the loop can exit at `i = 13` without ever fitting),
- always places dancers at the fixed `BACK_GAP = 5` regardless of aspect, so on a narrow phone the only way to fit the dancer line is to dolly the camera back until the instruments look small.

This feature replaces that search with two pure, testable functions in `src/lib/stage/frame.ts`:

1. **`dancerGapForAspect(aspect)`** — replaces the fixed `BACK_GAP` with an aspect-dependent gap, so narrow screens get a deeper gap (trading depth, which is cheap on a tall screen, for width) and wide screens get a shorter gap (trading width, which is cheap on a wide screen, for height).
2. **`fitCameraToPoints(points, aspect, vFovDeg, pitchDeg, fill)`** — a closed-form generalisation of the existing `fitCameraToBox` (which becomes a thin wrapper that expands a `Box` to its 8 corners and delegates). It fits an arbitrary point cloud — instrument box corners *and* every dancer's floor/head extent — in one non-iterative pass, which both proves the Fit_Guarantee and removes the iterative search entirely.

`placeDancers` takes the gap as a parameter instead of reading the module constant, so `scene.ts` can pass `dancerGapForAspect(camera.aspect)`. `refit()` builds one point list (instrument corners ∪ dancer extents) and calls `fitCameraToPoints` once.

## Architecture

```
scene.ts refit()
  1. compute Instrument_Box from root (unchanged, three.js Box3)
  2. cameraFrame = fitCameraToBox(box)                     [instruments-only frame, always computed first]
  3. gap = dancerGapForAspect(camera.aspect)               [frame.ts, pure]
  4. area = dancerArea(frontZ, gap)                        [halfWidth read from the step-2 frame at depth of frontZ - gap]
  5. slots = placeDancers(dancerSettings, area, gap)       [dancers.ts, pure; applyDancers rebuilds rigs only when area key changes]
  6. homes = dancers.positions() -> slot homes             [includes Arrange moves, excludes wander]
  7. points = [...instrumentBoxCorners, ...dancerExtentPoints(homes)]
  8. cameraFrame = fitCameraToPoints(points, aspect, FOV, pitch, FRAME_FILL)   [final frame, closed-form]
  9. updateCamera() / platform / fog / proxies (unchanged)
```

### Ordering and circularity

`placeDancers` needs `area.halfWidth`, which is the frustum half-width at the first dancer row, which depends on the camera frame, which (in the final fit) depends on the dancers. This is broken by ordering, as the current code already does: `halfWidth` is always read from the **instruments-only** frame of step 2, never from the final frame of step 8. Rules:

- `refit()` always recomputes the instruments-only frame (step 2) before `dancerArea`, so the area is a pure function of (Instrument_Box, aspect, pitch) and does not feed back from the previous final frame.
- `dancerArea` must use the same `gap` as `placeDancers` (it currently subtracts the fixed `BACK_GAP` when computing the depth; change it to take `gap`). Using the old constant here would measure the width at the wrong depth.
- `dancerArea` must not read the `cameraFrame` variable after step 8 of an earlier `refit()`. Any caller outside `refit()` (none today; `applyDancers` is only reached from `refit()` and the `mode === 'off'` path) must go through `refit()`.
- The final frame is wider than the instruments-only frame, so dancers placed to fit the narrower frame are inside it: homes are chosen against a frustum that is a subset of the final one, which cannot undercount width.

No new module boundary: `frame.ts` stays three.js-free (Requirement 5.5); `scene.ts` stays the only place that touches three.js objects and calls these pure functions with plain numbers.

## Components and Interfaces

### `src/lib/stage/frame.ts`

```ts
/**
 * Dancer_Gap by Aspect (Requirement 1).
 *
 * On a narrow (portrait) screen, horizontal space is the limiting dimension: the dancer
 * row's width is what threatens to overflow the frustum, and width overflow can only be
 * fixed by dollying the camera back, which shrinks the instruments too. Placing the dancers
 * *deeper* behind the instruments lets them sit further from the camera, where the frustum
 * is already wider, so the camera does not need to dolly back to fit them — the instruments
 * stay large. On a wide (landscape) screen, vertical space is the limiting dimension: a deep
 * gap pushes the dancers' heads higher up the (short) vertical field of view. A *shorter* gap
 * keeps the dancers' heads low on the screen, so the camera again does not need to pull back
 * to keep heads in frame, and the instruments stay large. The two ends of Gap_Range were
 * chosen to bracket the existing fixed BACK_GAP = 5 m only loosely (TODO(cultural-review):
 * this is a stage-blocking choice, not a cultural one, but the exact metres are tuned by eye
 * and unverified).
 *
 * Linear ramp between the two aspect anchors, clamped at the ends; non-finite or non-positive
 * aspect falls back to aspect 1 (Requirement 1.3).
 */
export const GAP_MIN_ASPECT = 0.6; // at or below this aspect, use GAP_MAX
export const GAP_MAX_ASPECT = 2.2; // at or above this aspect, use GAP_MIN
export const GAP_MAX = 3; // metres, narrow screens (Gap_Range upper bound)
export const GAP_MIN = 1.5; // metres, wide screens (Gap_Range lower bound)

export function dancerGapForAspect(aspect: number): number {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const t = (a - GAP_MIN_ASPECT) / (GAP_MAX_ASPECT - GAP_MIN_ASPECT);
  const clamped = Math.min(1, Math.max(0, t));
  return GAP_MAX - clamped * (GAP_MAX - GAP_MIN); // t=0 -> GAP_MAX, t=1 -> GAP_MIN
}

/** Floor + head extent points for one dancer home position (Requirement 2.4, 2.5, 2.6). */
export function dancerExtentPoints(homes: readonly V3[]): V3[] {
  const r = WALK_RADIUS_PLUS_BODY; // re-exported/imported from dance-walk.ts + DANCER_RADIUS, see below
  const headY = DEFAULT_CHARACTER_HEIGHT + HEAD_MARGIN;
  const pts: V3[] = [];
  for (const [x, y, z] of homes) {
    for (const dx of [-r, r]) for (const dz of [-r, r]) pts.push([x + dx, y, z + dz]); // floor footprint corners
    pts.push([x, y + headY, z]); // head point, straight up from home
  }
  return pts;
}

export const HEAD_MARGIN = 0.15; // Head_Margin, metres (TODO(cultural-review): clearance is a staging choice, TBC)

/**
 * Closed-form camera fit for an arbitrary point set (Requirement 2.1, 2.2, 2.3).
 * Generalises fitCameraToBox: same per-point distance solve, but over `points` directly
 * instead of over the 8 corners of a Box. fitCameraToBox(box, ...) === fitCameraToPoints(corners(box), ...).
 * Aim point (target) is the axis-aligned bounding-box centre of `points` (matches the
 * existing fitCameraToBox target rule, so Requirement 2.11's ≤5% distance-change bound holds
 * trivially when `points` is exactly a box's 8 corners).
 */
export function fitCameraToPoints(
  points: readonly V3[],
  aspect: number,
  vFovDeg = CAMERA_FOV_DEG,
  pitchDeg = CAMERA_PITCH_DEG,
  fill = FRAME_FILL,
): CameraFrame {
  const pts = points.length ? points : [[0, 0, 0] as V3];
  // ... bounding-box centre of pts, then the same per-point d = max(ca/(fill*tanH) - cc, cb/(fill*tanV) - cc, NEAR_CLEARANCE - cc)
  // loop as fitCameraToBox, but over `pts` instead of the 8 box corners.
}

export function fitCameraToBox(box: Box, aspect: number, vFovDeg = CAMERA_FOV_DEG, pitchDeg = CAMERA_PITCH_DEG, fill = FRAME_FILL): CameraFrame {
  return fitCameraToPoints(cornersOf(validBox(box) ? box : UNIT_BOX), aspect, vFovDeg, pitchDeg, fill);
}
```

`fitCameraToPoints` is the same closed-form distance solve `fitCameraToBox` already uses (one pass over a fixed point list, each point contributing a `width`/`height`/`near` candidate distance, take the max, centre = bounding-box centre), just parameterised over any point list instead of the box's 8 corners. This keeps the function pure, deterministic and non-iterative, which is what gives the Fit_Guarantee (Requirement 2.2) and the determinism property (Requirement 3.5) for free from the existing, already-tested math.

**Margin.** `fitCameraToPoints` scales each point to `FRAME_FILL = 0.92` of the half-extent, so fitted points land within about ±0.92 NDC, not at ±1. The Fit_Guarantee (±1, depth > 0) therefore holds with an 8 % margin. The margin is also what absorbs the small push `separateFrom` can add (see below). Property 61 asserts ±1; it may additionally assert `<= FRAME_FILL + 1e-6` for every point whose distance was not set by the `NEAR_CLEARANCE` term.

**Homes, not live positions.** `dancerExtentPoints` must receive slot homes. `dancers.positions()` returns `r.slot.x/z`, which is the home: `slot` is set from `placeDancers` and overwritten only by an Arrange move (`moved[key]` at build, `moveTo` while dragging). The wander offset (`r.walk.x/z`) is applied only to `r.holder.position` per frame and never written to `slot`. So `positions()` is stable per frame and the extent adds `WALK_RADIUS` exactly once. Never pass `holder.position` (it contains the wander and would count it twice). A comment at the call site and a note on `positions()` in `dancers.ts` should say "home, not current position".

`separateFrom` can push a dancer up to `0.6 - (spacing - 2 * WALK_RADIUS)` further when two neighbours wander toward each other (home spacing 1.2 m, so at most about 0.1 m past `WALK_RADIUS`). This overshoot is inside the 8 % `FRAME_FILL` margin for the supported aspects and is not added to the extent. Task 6.3's screenshots confirm it by eye.

**Arrange moves.** Moved dancers are included because `positions()` returns the overridden slot. `DANCER_LIMIT` (`arrange.ts`: x -4..4, z -5..1.5) bounds the homes, so the fit is always finite. A committed dancer move must call `refit()` (today `commitDancers()` only notifies and renders); without it a dragged dancer could leave the frame until the next unrelated refit. Moved dancers also change `backExtent` only through `placeDancers` slots (not overrides); the platform may not extend under a dancer moved behind the default row. That is a cosmetic gap and out of scope here.

`dancerExtentPoints` reads `WALK_RADIUS` from `dance-walk.ts` and `DANCER_RADIUS` from `dancers.ts` (not redefined) and adds them (`WALK_RADIUS + DANCER_RADIUS`) for the floor half-extent, and `DEFAULT_CHARACTER_HEIGHT + HEAD_MARGIN` (`1.72 + 0.15 = 1.87`) for the head height — one point per home position's 4 floor corners plus 1 head point, which upper-bounds every point the dancer's body can actually occupy at any wander offset and any heading (Requirement 2.4–2.6), because the real swept region (a cylinder of radius `WALK_RADIUS + DANCER_RADIUS` from the floor to head height) is contained in the axis-aligned box these 5 points bound.

### `src/lib/stage/dancers.ts`

```ts
export function placeDancers(
  s: { mode: DancerMode; who: DancerWho },
  area: { halfWidth: number; frontZ: number },
  gap: number = BACK_GAP, // Requirement 1.6: callers now pass dancerGapForAspect(aspect); default keeps old callers/tests working
): DancerSlot[] {
  // body unchanged except `frontZ - BACK_GAP - DEPTH_MARGIN` becomes `frontZ - gap - DEPTH_MARGIN`
}
```

`BACK_GAP` stays exported (Requirement 1.8 only requires `ROW_GAP`/`DANCER_RADIUS` to stay unchanged; `BACK_GAP` becomes the default-parameter fallback and the value existing unit tests that don't pass a gap still exercise) but `scene.ts` always passes an explicit gap from `dancerGapForAspect`.

### `src/lib/stage/scene.ts`

`refit()` changes:

1. Compute `gap = dancerGapForAspect(camera.aspect)` once per `refit()` (Requirement 1.7), after the instruments-only `fitCameraToBox` call that already opens `refit()` and before `dancerArea`.
2. Change `dancerArea(frontZ)` to `dancerArea(frontZ, gap)` and use `frontZ - gap` instead of `frontZ - BACK_GAP`. Pass `gap` into the `placeDancers(...)` call for `backExtent`, and make `applyDancers`/`dancers.setSettings` place with the same `gap` (it reaches `placeDancers` inside `createDancers`, so `setSettings` needs the gap too, for example as part of the `area` object: `{ halfWidth, frontZ, gap }`). Include the gap in the `dancerKey` string so an aspect change that only alters the gap still rebuilds the rigs.
3. In `commitDancers()` call `refit()` before `notifyLayout()` so a dragged dancer is re-fitted.
4. Delete the whole `search:` loop (the `near`/`pts`/`inst`/`for (let i...) for (let k...)` block, roughly lines 820–848). Replace it with:

```ts
if (box && dancers && dancerBuilt && !dancerFailed && dancerSettings.mode !== 'off') {
  const homes = dancers.positions().map((p): V3 => [p.x, 0, p.z]);
  const points: V3[] = [...boxCorners(bb), ...dancerExtentPoints(homes)];
  cameraFrame = fitCameraToPoints(points, camera.aspect, CAMERA_FOV_DEG, view.pitch, FRAME_FILL);
  updateCamera();
  if (scene.fog instanceof Fog) {
    const back = cameraFrame.distance + Math.max(0, bb.max.z - Math.min(...homes.map((h) => h[2])));
    scene.fog.near = Math.max(cameraFrame.distance * 1.8, back + 1);
    scene.fog.far = Math.max(cameraFrame.distance * 5, back + 8);
  }
}
```

5. When dancers are off/not loaded/failed (Requirement 2.9), `refit()` keeps the step-2 instruments-only frame exactly as today, so the ≤5 % bound in Requirement 2.11 holds because that code path is untouched.
6. `boxCorners(bb)` is a 6-line local helper that expands the three.js `Box3` into the same 8 `V3` corners `fitCameraToBox` already derives internally — kept in `scene.ts` since it touches a three.js type; `frame.ts` stays three.js-free.

This removes the 14×16-iteration search and the separate 4-corner `inst` list (which didn't cover rotated footprints); the full 8-corner `boxCorners(bb)` already comes from the three.js `Box3` of the whole rendered `root`, so Arrange rotations are included automatically (Requirement 2.3).

## Data Models

No new persisted data. New pure-function signatures only:

```ts
type V3 = readonly [number, number, number];

function dancerGapForAspect(aspect: number): number; // metres, in [GAP_MIN, GAP_MAX]
function dancerExtentPoints(homes: readonly V3[]): V3[]; // 5 points per home
function fitCameraToPoints(points: readonly V3[], aspect: number, vFovDeg?: number, pitchDeg?: number, fill?: number): CameraFrame;
function placeDancers(s: { mode: DancerMode; who: DancerWho }, area: { halfWidth: number; frontZ: number }, gap?: number): DancerSlot[];
```

## Error Handling

- `dancerGapForAspect`: total function, never throws; non-finite/non-positive input is treated as aspect 1 (same pattern as `safeAspect` already in `frame.ts`).
- `fitCameraToPoints`: empty `points` falls back to a single origin point (mirrors `fitCameraToBox`'s `UNIT_BOX` fallback for an invalid box), so it never throws and never divides by a zero-length point list.
- `dancerExtentPoints`: empty `homes` returns `[]`; non-finite coordinates in a home are not filtered here (callers already only pass finite dancer positions, as today).
- `refit()`: unchanged try/catch boundaries around `opts.onRefit?.()` and dancer-load failure (`failDancers()`), since neither new function can throw.

## Screenshot Script — `scripts/screenshot.mjs`

- Dev-only Node ESM script, not part of the Vite build graph (Requirement 4.10 — `playwright` is already a `devDependency`; verify it stays out of `dependencies`).
- Flow: `vite build` must already have produced `dist` (script assumes this, does not run the build itself); spawn `vite preview --port <fixed-or-ephemeral> --strictPort` as a child process, wait for its stdout to report the local URL (or poll the port), then launch Playwright Chromium once with:
  ```js
  chromium.launch({
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'],
  });
  ```
- One `page` is reused; for each of the 5 viewports (`360x740, 740x360, 768x1024, 1280x800, 2560x1080`) in sequence: `page.setViewportSize(...)`, navigate (first iteration) or let the already-loaded SPA re-layout (resize events already drive `scene.ts`'s resize handling), then wait for render.
- **Render-detected signal**: `scene.ts`'s `render()` function gets one extra line, `canvas.dataset.rendered = 'true';`, set after the first successful `renderer.render(scene, camera)` call of each session (cheap, no behavioural change, no new public API). The screenshot script polls with `page.waitForFunction(() => document.querySelector('canvas')?.dataset.rendered === 'true', { timeout: 30000 })` (Requirement 4.7, 4.8); on timeout it logs the viewport, continues to stop the preview server in a `finally`, and exits non-zero after all viewports are attempted (or immediately — the design treats "report and exit non-zero" as per-viewport, matching Requirement 4.8's "for a viewport").
- Each screenshot is saved as `docs/screenshots/stage-<width>x<height>.png` via `page.screenshot({ path })`.
- No `page.route`/network interception beyond what Playwright does by default; the script makes no fetch of its own, and the preview server only serves local `dist` files, satisfying Requirement 4.9.
- `finally` block always calls `previewProcess.kill()` (or the equivalent `child_process` teardown) whether the script succeeds, a viewport times out, or an unexpected error is thrown, satisfying Requirement 4.2's "stop the preview server when it finishes or fails".

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 58: Gap_Function totality and range

For any finite number `aspect`, `dancerGapForAspect(aspect)` returns a finite number within `[GAP_MIN, GAP_MAX]` (1.5 m to 3 m), including for `aspect` outside `[0.4, 3.0]`.

**Validates: Requirements 1.1, 1.2**

### Property 59: Gap_Function fallback for invalid aspect

For any non-finite, zero or negative `aspect`, `dancerGapForAspect(aspect)` equals `dancerGapForAspect(1)`.

**Validates: Requirements 1.3**

### Property 60: Gap_Function is monotonic non-increasing in aspect

For any two finite aspects `a1 < a2`, `dancerGapForAspect(a1) >= dancerGapForAspect(a2)`.

**Validates: Requirements 1.4**

### Property 61: fitCameraToPoints contains every point

For any non-empty list of finite points, any aspect in `[0.4, 3.0]`, the given vertical field of view and pitch, every point projected with `projectToNdc` under the frame returned by `fitCameraToPoints` has `|x| <= 1`, `|y| <= 1` and `depth > 0`.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6**

### Property 62: fitCameraToPoints is deterministic

For any two calls to `fitCameraToPoints` with equal arguments, the returned `CameraFrame` values are equal.

**Validates: Requirements 2.1, 3.5**

### Property 63: fitCameraToBox equals fitCameraToPoints over its corners

For any `Box` and aspect, `fitCameraToBox(box, aspect, ...)` equals `fitCameraToPoints(cornersOf(box), aspect, ...)`.

**Validates: Requirements 2.1, 2.11**

### Property 64: Full-scene fit keeps instruments and dancers in frame

For any aspect in `[0.4, 3.0]`, any `Instrument_Box` reachable within the Arrange limits of `src/lib/stage/layout.ts`/`arrange.ts`, any dancer count/mode offered by settings, and any subset of dancers moved to a position within `DANCER_LIMIT` (the moved position replaces that dancer's slot home), the point set built from that box's 8 corners plus `dancerExtentPoints` of the `placeDancers(..., dancerGapForAspect(aspect))` home positions all project inside NDC `±1` with `depth > 0` under `fitCameraToPoints`.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 1.6**

### Property 65: Dancer_Extent matches the exported constants

(Counts the wander radius once: extent points are built from slot homes, see "Homes, not live positions".)

For any home position, every point returned by `dancerExtentPoints` lies within `WALK_RADIUS + DANCER_RADIUS` horizontally of that home and at height `0` or `DEFAULT_CHARACTER_HEIGHT + HEAD_MARGIN`.

**Validates: Requirements 2.4, 3.6**

### Property 66: Instruments-alone fit matches the pre-existing framing within 5%

For any `Box` and aspect, the camera distance from `fitCameraToPoints(cornersOf(box), ...)` (dancers excluded) differs from the distance of a copy of the old `fitCameraToBox` formula kept in the test by at most 5%. Because `fitCameraToBox` now delegates to `fitCameraToPoints` (Property 63), this is close to trivially true; it is optional and guards only against a later edit of the distance formula.

**Validates: Requirements 2.9, 2.11**

### Property Reflection

- Properties 61 and 64 both assert frustum containment; 61 is the general-purpose primitive (any point list) and 64 is the integration-level instantiation tying it to real `Instrument_Box`/`placeDancers` data, so both are kept — 64 would not be exercised by 61 alone since it also validates `placeDancers`'s use of `dancerGapForAspect` (Requirement 1.6).
- Property 63 (equivalence to the old `fitCameraToBox` call) subsumes a separate "no behaviour change for instruments-only" property for the *shape* of the frame; Property 66 is kept distinct because it is about the quantitative 5% bound (Requirement 2.11), a different acceptance criterion from pure equivalence.
- A separate "`placeDancers` places the first row at `frontZ - gap`" property was considered but dropped as redundant: it is subsumed by Property 64, which already derives the dancer home positions through `placeDancers` with the aspect-dependent gap and checks the resulting points are in frame — a regression in the gap wiring would show up there.

## Testing Strategy

- **Unit tests** (`frame.test.ts`, `dancers.test.ts`): `dancerGapForAspect` at aspects 0.4, 1.0, 3.0, `NaN`, `0`, `-1` (Requirement 3.1); `fitCameraToBox`/`fitCameraToPoints` equivalence on one concrete box; `placeDancers` with an explicit `gap` argument differing from `BACK_GAP`.
- **Property tests**, one file per property per the `<module>.pNN.test.ts` convention, next unused numbers starting at `p58` (existing files run up to `p57`; no existing `Property` tag above 90 per the latest `quality.ts` work, so 58–66 are free):
  - `frame.p58.test.ts` — Property 58
  - `frame.p59.test.ts` — Property 59
  - `frame.p60.test.ts` — Property 60
  - `frame.p61.test.ts` — Property 61
  - `frame.p62.test.ts` — Property 62
  - `frame.p63.test.ts` — Property 63
  - `scene.p64.test.ts` (or `frame.p64.test.ts` if the full pipeline can be exercised without three.js — prefer composing `layoutSlots`/`placeDancers`/`dancerExtentPoints`/`fitCameraToPoints` directly, which are all three.js-free, so this stays a `frame.ts`-adjacent pure test) — Property 64
  - `frame.p65.test.ts` — Property 65
  - `frame.p66.test.ts` — Property 66
- All property tests use `fast-check` with `numRuns: 100` minimum and the `Feature: stage-fit-all-devices, Property N: <title>` tag (Requirement 3.7).
- `npx vitest --run --maxWorkers=1` must pass with no failures (Requirement 3.8).
- Screenshot script is verified manually (it is not a unit-testable artifact per se) by running it against a local `vite build` + the five required viewports and inspecting `docs/screenshots/*.png`; `scripts/vite-manifest.test.ts`/`check-budget.p16.test.ts`-style smoke coverage is out of scope unless the task phase decides to add a smoke test that the script file exists and exports no runtime code into the build.
