# Requirements Document

## Introduction

The 3D Stage currently frames the camera with a search in `refit()` (`src/lib/stage/scene.ts`) that raises the aim point and dollies back in 8 % steps until the dancers and four instrument corners project inside a fixed NDC margin. The search ignores the dancers' dance-walk wander and turning, ignores moved or rotated instruments in some corners of the box, and has no guarantee for extreme screen shapes. On narrow portrait phones and ultra-wide monitors, dancers or instruments can leave the picture.

This feature (1) places the dancer line at a distance from the instruments that depends on the screen aspect, computed by a documented pure function, and (2) guarantees that every instrument (including Arrange moves and rotations) and every dancer (head, feet, wander radius, turning) lies inside the camera frustum for every aspect from 0.4 to 3.0. Overlay UI may cover the edges of the picture. A Playwright script captures screenshots at five viewport sizes as evidence.

Existing constants this feature builds on: `CAMERA_FOV_DEG` = 50 and `CAMERA_PITCH_DEG` = 14 and `fitCameraToBox`/`projectToNdc` in `src/lib/stage/frame.ts`; `BACK_GAP` = 5, `ROW_GAP` = 1.2, `DANCER_RADIUS` = 0.35, `DEFAULT_CHARACTER_HEIGHT` = 1.72 and `placeDancers` in `src/lib/stage/dancers.ts`; `WALK_RADIUS` = 0.35 in `src/lib/stage/dance-walk.ts`. Performance budgets, device tiers and the test runner come from `tech.md` and are not restated beyond what this feature needs.

## Glossary

- **Stage**: The three.js 3D view (lazy chunk) showing the active instruments and the dancers.
- **Aspect**: Viewport width divided by viewport height, in CSS pixels.
- **Supported_Aspect_Range**: Aspect from 0.4 to 3.0 inclusive.
- **Instrument_Box**: The axis-aligned world box enclosing all active instruments after Arrange moves and rotations.
- **Dancer_Gap**: The distance in metres between the front of the Instrument_Box and the first dancer row. It replaces the fixed `BACK_GAP` of 5 m.
- **Gap_Function**: The pure function `dancerGapForAspect(aspect)` that returns the Dancer_Gap.
- **Gap_Range**: The closed interval 1.5 m to 3 m that bounds the Gap_Function result.
- **Dancer_Extent**: The set of world points a dancer can occupy: the home position grown by `WALK_RADIUS` in x and z, plus the `DANCER_RADIUS` body half-width, from the floor (y = 0) to head height `DEFAULT_CHARACTER_HEIGHT` (1.72 m) plus the Head_Margin.
- **Head_Margin**: Extra clearance above the head, 0.15 m.
- **Turning**: A dancer rotating about the vertical axis in the dance-walk away/face states; the Dancer_Extent already covers the body footprint at every heading through the `DANCER_RADIUS` circle.
- **Fit_Guarantee**: The property that every point of the Instrument_Box and the Dancer_Extent of every placed dancer projects inside the camera frustum (NDC x and y both within ±1, depth > 0) for the current Aspect.
- **Camera_Fit**: The pure function in `src/lib/stage/frame.ts` that returns a camera frame satisfying the Fit_Guarantee, replacing the iterative search in `refit()`.
- **Screenshot_Script**: `scripts/screenshot.mjs`, the Playwright script that captures the Stage at fixed viewport sizes.
- **Overlay_UI**: Instrument cards, buttons, the settings drawer and other DOM controls drawn over the Stage canvas.
- **Budget**: The bundle size limits in `tech.md` (initial shell ≤ 150 KB gzip, 3D chunk ≤ 250 KB gzip).

## Requirements

### Requirement 1

**User Story:** As a player on any screen shape, I want the dancers to stand at a sensible distance behind the instruments, so that both the instruments and the dancers look well sized.

#### Acceptance Criteria

1. THE Gap_Function SHALL be a pure function of the Aspect that returns a finite number of metres.
2. THE Gap_Function SHALL return a value within the Gap_Range for every finite Aspect, including values outside the Supported_Aspect_Range.
3. IF the Aspect is not a finite positive number, THEN THE Gap_Function SHALL return the value for Aspect 1.
4. THE Gap_Function SHALL return a value that never decreases as the Aspect decreases, so that narrower screens get an equal or larger gap.
5. THE Gap_Function SHALL be documented in a code comment that states the reasoning for the Gap_Range and for the direction of the aspect dependence.
6. WHEN `placeDancers` computes dancer positions, THE Stage SHALL place the first dancer row at the Dancer_Gap returned by the Gap_Function for the current Aspect instead of the fixed `BACK_GAP`.
7. WHEN the Aspect changes, THE Stage SHALL recompute the Dancer_Gap and the dancer positions before the next Camera_Fit.
8. THE Stage SHALL keep `ROW_GAP` and `DANCER_RADIUS` unchanged, so that the existing spacing and separation rules of `placeDancers` still hold.

### Requirement 2

**User Story:** As a player, I want everything on the Stage to stay inside the screen on any device, so that no instrument or dancer is cut off.

#### Acceptance Criteria

1. THE Camera_Fit SHALL be a pure function of the Instrument_Box, the dancer home positions, the Aspect, the vertical field of view and the camera pitch.
2. THE Camera_Fit SHALL return a camera frame that satisfies the Fit_Guarantee for every Aspect in the Supported_Aspect_Range.
3. THE Camera_Fit SHALL include in the fitted set all eight corners of the Instrument_Box, so that instruments moved or rotated in Arrange mode remain inside the frustum.
4. THE Camera_Fit SHALL include in the fitted set, for every placed dancer, the floor footprint (home position, including any position set by moving the dancer in Arrange mode and excluding the current wander offset, grown by `WALK_RADIUS` plus `DANCER_RADIUS`) and the head point at a height of 1.72 m plus the Head_Margin.
5. WHILE a dancer performs a dance-walk wander of up to `WALK_RADIUS` from home, THE Stage SHALL keep the whole Dancer_Extent inside the frustum.
6. WHILE a dancer is Turning, THE Stage SHALL keep the whole Dancer_Extent inside the frustum.
7. WHEN the active instruments, their placements, the dancer count, the dancer mode, a dancer's Arrange position or the Aspect change, THE Stage SHALL run the Camera_Fit and apply the resulting frame before the next rendered frame.
8. WHEN `refit()` runs, THE Stage SHALL call the Camera_Fit and SHALL NOT use an iterative distance or aim search.
9. IF the dancers are off, not yet loaded or failed to load, THEN THE Camera_Fit SHALL fit the Instrument_Box alone and SHALL still satisfy the Fit_Guarantee for the instruments.
10. THE Camera_Fit SHALL allow the Overlay_UI to overlap the outer edges of the picture and SHALL NOT reserve screen space for the Overlay_UI.
11. THE Camera_Fit SHALL keep the existing `FRAME_FILL` margin behaviour for the Instrument_Box alone, so that framing of a Stage without dancers does not become smaller than it is today by more than 5 % of the camera distance.

### Requirement 3

**User Story:** As a developer, I want the fit rules proven by tests, so that a later change cannot silently push things off screen.

#### Acceptance Criteria

1. THE project SHALL include unit tests for the Gap_Function covering Aspect 0.4, 1.0, 3.0, a non-finite value, zero and a negative value.
2. THE project SHALL include a property-based test (minimum 100 runs) that the Gap_Function result is within the Gap_Range for any finite Aspect.
3. THE project SHALL include a property-based test (minimum 100 runs) that the Gap_Function is monotonic non-increasing in Aspect.
4. THE project SHALL include a property-based test (minimum 100 runs) that, for any Aspect in the Supported_Aspect_Range, any Instrument_Box within the Arrange limits of `src/lib/stage/layout.ts`, any dancer count and mode offered by the settings and any dancers moved within `DANCER_LIMIT`, every corner of the Instrument_Box and every Dancer_Extent corner projects inside NDC ±1 with depth > 0 under the frame returned by the Camera_Fit.
5. THE project SHALL include a property-based test (minimum 100 runs) that the Camera_Fit is deterministic: equal inputs give an equal frame.
6. THE project SHALL include a test that the Dancer_Extent used by the Camera_Fit equals the height 1.72 m plus the Head_Margin and the radius `WALK_RADIUS` plus `DANCER_RADIUS`, read from the exported constants.
7. THE project SHALL tag each property test with `Feature: stage-fit-all-devices, Property N: <title>` and place it next to its module as `<module>.pNN.test.ts`.
8. WHEN `npx vitest --run --maxWorkers=1` runs, THE test suite SHALL pass with no failing test.

### Requirement 4

**User Story:** As the maintainer, I want screenshots at common screen sizes, so that I can check the fit by eye and attach evidence to the submission.

#### Acceptance Criteria

1. THE Screenshot_Script SHALL be the file `scripts/screenshot.mjs`, run with Node.
2. THE Screenshot_Script SHALL serve the built `dist` folder with `vite preview` and SHALL stop the preview server when it finishes or fails.
3. THE Screenshot_Script SHALL capture one screenshot for each of these viewport sizes in CSS pixels: 360x740, 740x360, 768x1024, 1280x800 and 2560x1080.
4. THE Screenshot_Script SHALL use the single Chromium browser of Playwright and SHALL capture the viewports one after another, not in parallel.
5. THE Screenshot_Script SHALL start Chromium with SwiftShader software WebGL flags so that the 3D Stage renders without a GPU.
6. THE Screenshot_Script SHALL save each image in `docs/screenshots/` with a file name that contains the viewport width and height.
7. WHEN a screenshot is taken, THE Screenshot_Script SHALL wait until the Stage canvas has rendered a frame before capturing.
8. IF the Stage canvas does not render within 30 seconds for a viewport, THEN THE Screenshot_Script SHALL report the viewport size, exit with a non-zero code and still stop the preview server.
9. THE Screenshot_Script SHALL make no network request to any host other than the local preview server.
10. THE project SHALL add the `playwright` package as a development dependency only, so that no Playwright code enters the shell chunk or the 3D chunk.

### Requirement 5

**User Story:** As a project owner, I want this change to leave the app's existing guarantees intact, so that fitting the screen does not cost size, privacy or cultural accuracy.

#### Acceptance Criteria

1. WHEN `vite build` and `scripts/check-budget.ts` run, THE build SHALL keep the initial shell at or below 150 KB gzip and the 3D chunk at or below 250 KB gzip.
2. THE Stage SHALL make no network request while computing the Gap_Function or the Camera_Fit.
3. THE Gap_Function and the Camera_Fit SHALL read no instrument names, tunings, rhythms or lesson data, and SHALL add no culture-specific claim.
4. WHERE a new constant is a layout value that a Ugandan musician or cultural institution has not validated, THE source file SHALL mark it with a `// TODO(cultural-review)` comment and the documentation SHALL describe it as TBC.
5. THE Gap_Function and the Camera_Fit SHALL be pure TypeScript with no three.js import, so that they stay in the existing frame module and add no runtime dependency to the shell chunk.
6. WHEN the Reduced_Motion setting is on, THE Stage SHALL apply the same Camera_Fit and keep the Fit_Guarantee.
