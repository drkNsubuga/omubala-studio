# Implementation Plan: arrange-dial-notation-i18n

## Overview

TypeScript (strict) + Svelte 5 runes. Pure logic goes in `src/lib/stage/` (`notation.ts`, `dial.ts`, `label-layout.ts`, `small-screen.ts`) and is built first. Then `scene.ts` gets the dial hooks, `data/i18n.json` gets full `en`/`lg` coverage, and the Svelte components are wired last.

Rules for this plan:
- All tasks are required. There are no optional (`*`) tasks.
- Each file has exactly one owning task. Tasks in the same wave never edit the same file.
- `data/i18n.json` is owned only by task 4.1. Component tasks (6.x) read keys from it and must not edit it. If a key is missing, use the closest existing key and say so in the task notes, or add it in the next 4.1-style follow-up.
- Property tests live in `<module>.pNN.test.ts`, use `numRuns: 100` or more, and carry the tag `Feature: arrange-dial-notation-i18n, Property N: <title>`. Property 17 uses `i18n-keys.p17.test.ts` because `i18n.p17.test.ts` already exists for an older spec.
- Do not modify `.kiro/specs/omuziki-studio`. Do not add dependencies to `package.json` (Requirement 16.3).
- Note names, zone glyphs and every Luganda string are TBC. Mark them `TBC` with `// TODO(cultural-review)` per the culture-and-ethics steering.
- Test command everywhere: `node node_modules/vitest/vitest.mjs --run --maxWorkers=1` (the machine is low on RAM). Scope with a file path argument where possible.
- Constants: `MIN_STICKER_PX = 10` (font floor), `MAX_STICKER_PX = 16` (font ceiling), `MIN_TARGET_PX = 18` (smallest on-screen target that gets its own sticker), as in `design.md`.

## Tasks

- [x] 1. Pure Stage modules
  - [x] 1.1 Create `src/lib/stage/notation.ts` and `notation.test.ts`
    - Implement `noteName`, `noteLabel` (`≈` prefix), `NOTE_TBC_DESCRIPTION` (i18n key name), `zoneGlyph`, `SHAKER_GLYPH`, `noteRangeLabel` as in design.md.
    - Sharp spelling, A4 = 440 Hz, C4 convention. Return `null` for non-finite or non-positive input. Never throw.
    - Mark glyphs and note naming `TBC` with `// TODO(cultural-review)`.
    - Unit tests: A4 = 440 gives "A4", about 261.63 gives "C4", `SHAKER_GLYPH` is non-empty, `NaN`/`0`/negative give `null`, `noteRangeLabel` equal ends give a single name.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 9.3_

  - [x] 1.2 Create `src/lib/stage/dial.ts` and `dial.test.ts`
    - Implement `DialAction`, `DIAL_ACTIONS` (exactly 16), `DialEffect`, `dialEffect`, `isDisabledFor`, `ZOOM_STEP_FACTOR`, `Rect`, `DIAL_SIZE` (208 x 260), `DIAL_LAYOUT` (target rects per action, select-next has two), `placeDial`, `ringAngleDelta`. Import `MOVE_STEP`, `ROTATE_STEP` and the zoom/orbit limits from `arrange.ts` without editing it.
    - `dialEffect` mirrors `arrangeKeyAction` deltas 1:1. `placeDial` considers four corners plus bottom-centre, and returns the first candidate clamped into bounds if bounds are degenerate.
    - `ringAngleDelta` returns the angular change in degrees, normalised to -180..180.
    - Unit tests: 16 actions; `reset-layout` gives `{reset:true}`; `done` gives `{done:true}`; every action has a `dial.<action>` key in `data/i18n.json` `en` (this test relies on task 4.1, so run it after 4.1; it may fail until then); every `DIAL_LAYOUT` rect is at least 44 x 44, inside `DIAL_SIZE` and non-overlapping, every action has at least one rect, and `DIAL_SIZE` fits 320 x 568.
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 2.1, 3.1, 5.1, 5.2, 5.3_

  - [x] 1.3 Create `src/lib/stage/label-layout.ts` and `label-layout.test.ts`
    - Implement `MIN_STICKER_PX = 10`, `MAX_STICKER_PX = 16`, `MIN_TARGET_PX = 18`, `KEY_BADGE_RATIO`, `TargetRect`, `StickerPlacement`, `layoutLabels` using the three deterministic passes in design.md (size and content, merge, collision).
    - Targets whose shorter side is below `MIN_TARGET_PX`, or whose rect is degenerate, are hidden or merged. `fontPx` is clamped to `[MIN_STICKER_PX, MAX_STICKER_PX]` and scaled by target size.
    - Key badge only when `likelyKeyboard` is true and a key is assigned. Its font size is `KEY_BADGE_RATIO` times the primary size.
    - Unit tests: all targets at one position give one sticker, a merged range reads like "C4–E4", and a degenerate rect never yields a visible sticker.
    - _Requirements: 7.1, 7.2, 7.3, 8.3, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 1.4 Create `src/lib/stage/small-screen.ts` and `small-screen.test.ts`
    - Pure helpers: `MIN_TOUCH_PX = 44`, `isSmallScreen(width)` (320 to 700 inclusive), `zoomToReach(minTargetPx, currentZoom)` returning `{ zoom, reachable }` clamped to `ZOOM_MIN`..`ZOOM_MAX` (import from `arrange.ts`), and `hitAreasOverlap(rects)` for the non-overlap check.
    - No `three` import, no DOM, never throws on non-finite input.
    - Unit tests: 320 and 700 are small, 319 and 701 are not; zoom is clamped; a target already at 44 px needs no zoom.
    - _Requirements: 10.1, 10.2, 10.3, 10.4_

  - [x] 1.5 Write property test for note-name accuracy in `src/lib/stage/notation.p01.test.ts`
    - **Property 1: Note name is within 50 cents of the input frequency**
    - **Validates: Requirements 6.1, 6.8, 17.1**

  - [x] 1.6 Write property test for note-name format in `src/lib/stage/notation.p02.test.ts`
    - **Property 2: Note name format is sharp-spelled with an octave number**
    - **Validates: Requirements 6.2**

  - [x] 1.7 Write property test for invalid frequency in `src/lib/stage/notation.p03.test.ts`
    - **Property 3: No note name for non-finite or non-positive frequency**
    - **Validates: Requirements 6.7**

  - [x] 1.8 Write property test for approximate label and zone glyphs in `src/lib/stage/notation.p04.test.ts`
    - **Property 4: Visible note label is marked approximate and the glyph is zone-distinct**
    - **Validates: Requirements 6.3, 6.5**

  - [x] 1.9 Write property test for dial/keyboard equivalence in `src/lib/stage/dial.p05.test.ts`
    - **Property 5: Dial action effects match the keyboard mapping exactly**
    - **Validates: Requirements 1.4, 1.5, 1.8, 1.11**

  - [x] 1.10 Write property test for zoom and orbit clamping in `src/lib/stage/dial.p06.test.ts`
    - **Property 6: Zoom and orbit dial actions stay within their clamped ranges**
    - **Validates: Requirements 1.6, 1.7**

  - [x] 1.11 Write property test for Dancer disabled controls in `src/lib/stage/dial.p07.test.ts`
    - **Property 7: Dancer selection disables exactly the rotation controls**
    - **Validates: Requirements 3.1, 3.2**

  - [x] 1.12 Write property test for ring-drag rotation in `src/lib/stage/dial.p09.test.ts`
    - **Property 9: Ring drag rotates by the angular change of the pointer**
    - Test `ringAngleDelta` composed with `normaliseDeg` from `arrange.ts`. Use the `scene.ts` `rotateBy` harness only if it runs headless.
    - **Validates: Requirements 2.1**

  - [x] 1.13 Write property test for dial placement in `src/lib/stage/dial.p10.test.ts`
    - **Property 10: Dial placement avoids the selected item when possible, else minimizes overlap**
    - **Validates: Requirements 5.1, 5.2, 5.3**

  - [x] 1.14 Write property test for non-overlap in `src/lib/stage/label-layout.p11.test.ts`
    - **Property 11: Label layout never produces overlapping or excess visible stickers**
    - **Validates: Requirements 9.1, 9.5, 9.6**

  - [x] 1.15 Write property test for determinism in `src/lib/stage/label-layout.p12.test.ts`
    - **Property 12: Label layout is deterministic**
    - **Validates: Requirements 9.4**

  - [x] 1.16 Write property test for small targets in `src/lib/stage/label-layout.p13.test.ts`
    - **Property 13: Small targets are hidden or merged, never shown undersized**
    - Use `MIN_TARGET_PX` as the threshold.
    - **Validates: Requirements 9.2**

  - [x] 1.17 Write property test for merged range text in `src/lib/stage/label-layout.p14.test.ts`
    - **Property 14: Merged sticker text is the note range of its members**
    - **Validates: Requirements 9.3**

  - [x] 1.18 Write property test for font size in `src/lib/stage/label-layout.p15.test.ts`
    - **Property 15: Sticker font size is clamped and grows with target size**
    - Bounds are `[MIN_STICKER_PX, MAX_STICKER_PX]`.
    - **Validates: Requirements 8.3**

  - [x] 1.19 Write property test for key badge in `src/lib/stage/label-layout.p16.test.ts`
    - **Property 16: Key badge presence matches Likely_Keyboard and key assignment**
    - **Validates: Requirements 7.1, 7.2, 7.3**

- [x] 2. Checkpoint - pure modules
  - Run `node node_modules/vitest/vitest.mjs --run --maxWorkers=1 src/lib/stage`. Ensure all tests pass, ask the user if questions arise.

- [x] 3. Stage scene integration
  - [x] 3.1 Extend `src/lib/stage/scene.ts` and `stage-scene.test.ts`
    - Add `applyDialAction(action)` (dispatch via `dialEffect` to existing move/rotate/select/reset/zoom/orbit paths; no-op when `isDisabledFor`), `rotateBy(deltaDeg, {commit})` (live without `onLayoutChange`; commit snaps to `ROTATE_STEP` and calls it once; ignored for a Dancer), `labelRects()` (screen rects per Target plus the Selected_Item rect), and a Stage_Zoom_Assist method using `zoomToReach` from `small-screen.ts` that zooms or focuses on the Selected_Item.
    - Extend `stage-scene.test.ts`: dial action equals keyboard path for a sample, `rotateBy` live and commit behaviour, `labelRects` recomputed after resize, refit and layout commit, zoom assist stays inside `ZOOM_MIN`..`ZOOM_MAX`.
    - Do not duplicate placement or clamp logic from `arrange.ts`.
    - _Requirements: 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 2.1, 2.2, 2.3, 3.3, 5.4, 8.4, 10.2, 10.4_

  - [x] 3.2 Write property test for disabled actions and Dancer ring drags in `src/lib/stage/scene.p08.test.ts`
    - **Property 8: Disabled dial actions and dancer ring drags are no-ops**
    - Use the same headless scene harness as `stage-scene.test.ts`.
    - **Validates: Requirements 2.3, 3.3**

- [x] 4. i18n data, helpers and view-models
  - [x] 4.1 Grow `data/i18n.json` to full coverage
    - Read every hardcoded user-visible English string in Learn, About, SettingsDrawer, RecordBar, TakePanel, LoopPanel, Stage3D, App, TapToStart, FallbackView, GhostDancer and InstrumentPicker (including `aria-label`, `title`, placeholders, legends). Add one namespaced `en` key per string (`learn.*`, `about.*`, `settings.*`, `record.*`, `take.*`, `loop.*`, `stage.*`, `app.*`, `tap.*`, `fallback.*`, `ghost.*`, `picker.*`).
    - Add the new keys: `dial.<action>` for all 16 actions, `dial.ring`, `arrange.*`, `note.tbc` (used as `NOTE_TBC_DESCRIPTION`), `sticker.*`, zoom-assist labels, and the About draft-Luganda note and TBC-list entries for Note_Names, Zone_Glyphs and Luganda strings.
    - Add a non-empty `lg` draft for every `en` key with identical `{placeholder}` tokens. Keep `status: "TBC"` and the `TODO(cultural-review)` field.
    - List the final key list in the task notes so component tasks can use it.
    - _Requirements: 11.4, 12.1, 12.2, 12.3, 14.1, 14.2, 4.2_

  - [x] 4.2 Add `tEn` helper in `src/lib/i18n.ts` and create `src/lib/i18n.test.ts`
    - `tEn(key)` reads `dictionary.en[key] ?? key`. `t()` stays unchanged.
    - Unit tests: `status === 'TBC'`, a `TODO(cultural-review)` marker exists, `t` falls back lg to en to key (Requirement 12.6).
    - _Requirements: 12.2, 12.3, 12.6, 13.1_

  - [x] 4.3 Write property test for dictionary completeness in `src/lib/i18n-keys.p17.test.ts`
    - **Property 17: Every English dictionary key has a non-empty Luganda value with matching placeholders**
    - **Validates: Requirements 12.1, 12.4, 12.5, 17.4**

  - [x] 4.4 Write property test for locale edit in `src/lib/ui/drawer.p18.test.ts`
    - **Property 18: Locale change touches only the locale field**
    - **Validates: Requirements 11.5**

  - [x] 4.5 Write property test for locale persistence in `src/lib/settings.p19.test.ts`
    - **Property 19: Locale persists across a save/load round trip**
    - Use the in-memory storage stub pattern from `settings.test.ts`. Assert no `fetch` call.
    - **Validates: Requirements 11.6**

  - [x] 4.6 Add `nameDisplay` to `src/lib/ui/cards.ts` and create `src/lib/ui/cards.test.ts`
    - `nameDisplay(tr, labelKey, locale)` returns `{ primary, secondary }`. `secondary` is `null` for `en`, and the English name for other locales (via `tEn`).
    - Unit tests: `en` gives a single name, `lg` gives Local_Name above English.
    - _Requirements: 13.1, 13.2, 13.3_

  - [x] 4.7 Write property test for name display in `src/lib/ui/cards.p20.test.ts`
    - **Property 20: Instrument name display matches the active locale**
    - **Validates: Requirements 13.1, 13.2**

- [x] 5. Checkpoint - data and logic
  - Run `node node_modules/vitest/vitest.mjs --run --maxWorkers=1` and `node scripts/validate-data.mjs`. Ensure all tests pass, ask the user if questions arise.

- [x] 6. Components and wiring
  - [x] 6.1 Create `src/lib/views/ArrangeDial.svelte`
    - Thin renderer over `dial.ts` with props from design.md. Compact 208 x 260 px layout from `DIAL_LAYOUT`: inner D-pad (4 move) around a non-interactive centre hub, a ring of 8 primary targets (rotate L/R, zoom +/-, orbit L/R/up/down) at 22.5 degree offsets, and a secondary row of 4 pills (select-previous, select-next, reset-layout, done). One `<button>` per `DIAL_LAYOUT` rect (exactly one per action, 16 in total), each with a hit area of at least 44 x 44 px, a visible label or icon and `aria-label={tr('dial.' + action)}`. The ring drag surface is the annulus behind the ring targets.
    - `aria-disabled="true"` and a dimmed class for rotate-left, rotate-right and the ring when `selectedIsDancer`. Disabled segments do nothing when activated.
    - Ring drag uses `ringAngleDelta`, calling `onRingDrag(delta, {commit:false})` then `{commit:true}` on release. It is ignored for a Dancer.
    - Fits within the 320 x 568 viewport (`DIAL_SIZE`). Animated show/hide (short fade and scale) when `reducedMotion` is false; no transitions when it is true. Position comes from `placeDial`.
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 5.1_

  - [x] 6.2 Wire `src/lib/views/Stage3D.svelte`
    - Replace the `.arrange-bar` rotate buttons with `<ArrangeDial>` (shown only in Arrange_Mode). `done` sets `arranging = false`. Recompute dial position on resize and selection change.
    - Add the `.stickers` overlay from `layoutLabels(stage.labelRects(), ...)`, recomputed on resize, `onRefit` and layout commit. Stickers use `pointer-events: none` and stay upright. Fold the old `.key-label` badges into it. Compute `likelyKeyboard` once on mount (`(pointer: fine)` or any assigned key).
    - Sticker text comes from `notation.ts`. The accessible description uses the `note.tbc` key.
    - On Small_Screen, expose Stage_Zoom_Assist (button calling the `scene.ts` method) when any Target is under 44 px.
    - Move every hardcoded English string in the file to `tr(...)` keys.
    - _Requirements: 1.1, 1.2, 4.5, 5.4, 6.3, 6.4, 6.5, 6.6, 7.1, 7.2, 7.3, 8.1, 8.2, 8.4, 8.5, 9.1, 10.1, 10.2, 10.3, 10.4, 10.5, 11.3, 11.4_

  - [x] 6.3 Localise `src/lib/views/Learn.svelte`
    - Replace hardcoded English (speed labels, chips, hints, aria labels) with `tr(...)` keys from `data/i18n.json`. Lesson position, progress, timing and grades must be fully preserved on locale change (no restart).
    - _Requirements: 11.1, 11.3, 11.4, 11.5_

  - [x] 6.4 Localise `src/lib/views/About.svelte` and `src/lib/about.ts`
    - Move strings to keys. Add the visible draft-Luganda TBC note and list Note_Names, Zone_Glyphs and Luganda strings among TBC data, all in the current Locale. Keep the consultant unnamed unless confirmed.
    - _Requirements: 11.4, 14.1, 14.2_

  - [x] 6.5 Localise `src/lib/views/SettingsDrawer.svelte`
    - Move legends, option labels and aria labels to keys. The language button keeps using `edit.locale`.
    - _Requirements: 11.1, 11.3, 11.4_

  - [x] 6.6 Localise `src/lib/views/RecordBar.svelte`
    - Move strings to keys. Recording state must not reset on locale change.
    - _Requirements: 11.3, 11.4, 11.5_

  - [x] 6.7 Localise `src/lib/views/TakePanel.svelte`
    - _Requirements: 11.3, 11.4_

  - [x] 6.8 Localise `src/lib/views/LoopPanel.svelte`
    - _Requirements: 11.3, 11.4_

  - [x] 6.9 Localise `src/lib/views/TapToStart.svelte`
    - _Requirements: 11.3, 11.4_

  - [x] 6.10 Localise `src/lib/views/FallbackView.svelte`
    - Move group and aria labels to keys. Keep every playable target at least 44 px on a Small_Screen, or reachable through zoom assist, using `small-screen.ts` where needed.
    - _Requirements: 10.1, 10.4, 11.3, 11.4_

  - [x] 6.11 Localise `src/lib/views/GhostDancer.svelte`
    - _Requirements: 11.3, 11.4_

  - [x] 6.12 Update `src/lib/views/InstrumentPicker.svelte` for dual names
    - Use `nameDisplay` per card and chip. For `lg`, Local_Name is primary and English sits below in a `<small>`. For `en`, render the current single name and subtitle. Disabled, active and limit logic is unchanged. Move any remaining hardcoded strings to keys.
    - _Requirements: 13.1, 13.2, 13.3, 11.4_

  - [x] 6.13 Wire `src/App.svelte`
    - Add `$effect(() => { document.documentElement.lang = settings.locale; })` next to the `saveSettings` effect. Move remaining hardcoded English to keys. Pass `tr` and any new props to the updated components.
    - _Requirements: 11.1, 11.2, 11.4, 11.5, 11.6_

  - [x] 6.14 Update component tests: `src/lib/views/views.test.ts`, `src/lib/about.test.ts`, and create `src/lib/views/i18n-hardcoded.test.ts`
    - `i18n-hardcoded.test.ts` scans the UI_Component_Set sources for user-visible English text outside `tr(...)`, and checks that every `tr('key')` literal exists in `en`.
    - Fix existing assertions that depended on old English strings. Add checks: `<html lang>` follows the locale, About shows the draft note and TBC list, `ArrangeDial` renders a labelled button for each of the 16 actions (select-next appears twice), dial `aria-disabled` for Dancer, stickers carry `pointer-events: none`.
    - _Requirements: 1.1, 1.2, 3.1, 8.5, 11.2, 11.4, 14.1, 14.2_

- [x] 7. Checkpoint - full build and gates
  - Run, in order: `node node_modules/vitest/vitest.mjs --run --maxWorkers=1`, `npm run build`, `npm run check-budget`, `node scripts/check-a11y.mjs`, `node scripts/validate-data.mjs`. Confirm Shell_Budget and Stage_Chunk_Budget pass and `package.json` dependencies are unchanged. Ensure all tests pass, ask the user if questions arise.
  - _Requirements: 16.1, 16.2, 16.3, 16.4_

- [x] 8. Documentation
  - [x] 8.1 Update `docs/changelog.md` and `docs/instrument-notes.md`
    - `docs/changelog.md`: add an entry for the Arrange_Dial, Note_Stickers, Small_Screen_Play and full Luganda drafts. Include the i18n gap note: the earlier `lg` table held about eight keys and many components used hardcoded English, so switching Locale changed almost nothing; this feature moves the UI_Component_Set strings into `data/i18n.json`.
    - `docs/instrument-notes.md`: note that displayed Note_Names are approximate equal-tempered Western references (A4 = 440 Hz, sharp spelling), are not claims about traditional tunings, and are TBC pending cultural review. Mention drum Zone_Glyphs and the shaker glyph as TBC.
    - State only verified claims. Do not edit `docs/devpost-submission.md`.
    - _Requirements: 6.3, 6.4, 14.2, 15.1, 15.2_

- [x] 9. Final checkpoint
  - Re-run `node node_modules/vitest/vitest.mjs --run --maxWorkers=1`, `npm run build`, `npm run check-budget`, `node scripts/check-a11y.mjs`, `node scripts/validate-data.mjs`. Ensure all tests pass, ask the user if questions arise.

## Notes

- Every task is required. Property tests validate universal properties from design.md and unit tests cover examples and edge cases.
- Property 8 is placed with the scene module because it needs the scene dispatch. Property 9 tests the pure angle maths in `dial.ts`.
- Task 1.2's i18n key test needs task 4.1 finished. If it runs earlier in a single worker, rerun after wave 0.
- Run the long build and gate commands manually if the agent shell times out.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.4", "4.1", "4.2"] },
    {
      "id": 1,
      "tasks": [
        "1.3", "1.5", "1.6", "1.7", "1.8", "1.9", "1.10", "1.11", "1.12", "1.13",
        "3.1", "4.3", "4.4", "4.5", "4.6",
        "6.1", "6.3", "6.4", "6.5", "6.6", "6.7", "6.8", "6.9", "6.10", "6.11"
      ]
    },
    {
      "id": 2,
      "tasks": ["1.14", "1.15", "1.16", "1.17", "1.18", "1.19", "3.2", "4.7", "6.2", "6.12"]
    },
    { "id": 3, "tasks": ["6.13", "8.1"] },
    { "id": 4, "tasks": ["6.14"] }
  ]
}
```
