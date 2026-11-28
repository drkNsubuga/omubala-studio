# Design Document

## Overview

This feature adds four pure modules and a thin UI layer on top of the existing
Stage (`src/lib/stage/scene.ts`), re-using existing constants and functions
from `src/lib/stage/arrange.ts` and `src/lib/stage/frame.ts` rather than
duplicating them. It also grows `data/i18n.json` to full coverage and makes
every component in `UI_Component_Set` locale-aware.

Everything that can be a pure function is written as one, both to satisfy the
Property-Based Testing strategy and to keep the Stage_Chunk_Budget headroom
(5 KB remaining before the 250 KB gzip limit). New pure modules
(`dial.ts`, `notation.ts`, `label-layout.ts`) have no `three` import and can be
unit-tested with Vitest alone, without a WebGL context — matching the existing
pattern in `arrange.ts` and `frame.ts`. `ArrangeDial.svelte` is a thin renderer
over `dial.ts`'s output and ships inside the Stage3D lazy chunk since it is
only used in Arrange_Mode on the 3D Stage.

### Budget plan

| Addition | Target chunk | Est. gzip |
|---|---|---|
| `stage/dial.ts` (pure) | Stage chunk | ~1.0 KB |
| `stage/notation.ts` (pure) | Stage chunk | ~0.8 KB |
| `stage/label-layout.ts` (pure) | Stage chunk | ~1.3 KB |
| `views/ArrangeDial.svelte` | Stage chunk | ~2.5 KB |
| Stage3D.svelte additions (stickers overlay, dial wiring) | Stage chunk | ~1.5 KB |
| i18n dictionary growth (~100 keys x2 locales) | Shell (JSON, not JS) | data file, not counted against JS budgets |
| InstrumentPicker / cards.ts dual-name logic | Shell | ~0.3 KB |

Total new Stage-chunk JS is estimated at ~7.1 KB gzip, leaving the 230 KB
current usage at ~237 KB, under the 250 KB `Stage_Chunk_Budget`. `notation.ts`
and `label-layout.ts` have no DOM or `three` dependency, so if the budget is
ever tight they can be moved to the shell without changing their API; `dial.ts`
depends only on `arrange.ts` types, which is Stage-only today, so it stays in
the Stage chunk. `scripts/check-budget.ts` is unchanged and continues to be the
enforcement point (Requirement 16.4).

No new dependencies are added (Requirement 16.3): the dial's ring-drag angle
math reuses `gestureDelta`-style trigonometry already used in `arrange.ts`, and
note naming is plain arithmetic.

## Architecture

```
Stage3D.svelte
 ├─ ArrangeDial.svelte          (new: renders dial.ts output, dispatches actions)
 ├─ <stickers overlay>           (new: renders label-layout.ts output over Target labels)
 └─ StageHandle (scene.ts)
     ├─ applyDialAction(action)  (new method, delegates to existing moveSelected / rotateSelected / selectNext / resetLayout / zoom+orbit helpers)
     ├─ rotateBy(deltaDeg, {commit}) (new: generalizes rotateSelected to support live ring-drag + separate commit/snap step)
     └─ labelRects(): TargetRect[] (new: screen rects per Target, used by label-layout.ts and dial.ts placement)

stage/dial.ts        (new, pure)   — Dial_Action catalogue, keyboard-equivalence mapping, ring angle math, dial placement among 5 candidate rects
stage/notation.ts    (new, pure)   — noteName(freqHz), zoneGlyph(zone), shakerGlyph, merged-range formatting
stage/label-layout.ts(new, pure)   — layout(targets: TargetRect[]) -> StickerPlacement[], collision + merge + font sizing

i18n.ts / data/i18n.json  (grown)  — full `en`/`lg` coverage, placeholder-token property
ui/cards.ts (grown)                — dual-name (Local_Name + English) view-model for Locale != en
App.svelte                         — `<svelte:body>`/effect setting `document.documentElement.lang`
```

`dial.ts`, `notation.ts` and `label-layout.ts` follow the existing convention
in `src/lib/stage/arrange.ts` and `frame.ts`: no `three` import, deterministic,
defensive against non-finite input, never throw.

## Components and Interfaces

### `src/lib/stage/dial.ts` (new, pure)

```ts
import type { ArrangeKey } from './arrange';
import { MOVE_STEP, ROTATE_STEP } from './arrange';

export type DialAction =
  | 'move-left' | 'move-right' | 'move-up' | 'move-down'
  | 'rotate-left' | 'rotate-right'
  | 'zoom-in' | 'zoom-out'
  | 'orbit-left' | 'orbit-right' | 'orbit-up' | 'orbit-down'
  | 'select-next' | 'select-previous'
  | 'reset-layout' | 'done';

export const DIAL_ACTIONS: readonly DialAction[] = [ /* all 16, Requirement 1.3 */ ];

/** Pure effect of one Dial_Action: at most one of each kind, matching the keyboard mapping 1:1. */
export interface DialEffect {
  move?: { dx: number; dz: number };
  rotate?: { deg: number };
  zoom?: { dir: 1 | -1 };
  orbit?: { dYaw: number; dPitch: number };
  cycle?: { dir: 1 | -1 };
  reset?: true;
  done?: true;
}

/** Table-driven; mirrors arrangeKeyAction's deltas 1:1 (Requirement 1.11). */
export function dialEffect(action: DialAction): DialEffect;

/** True for rotate-left, rotate-right and the ring when the selection is a Dancer (Requirement 3.1). */
export function isDisabledFor(action: DialAction | 'ring', isDancer: boolean): boolean;

/** Fixed dial size in CSS px (round part 208 x 208 plus 8 px gap plus 44 px pill row). */
export const DIAL_SIZE: { w: number; h: number }; // { w: 208, h: 260 }

/** Target rects (relative to the dial's top-left) per action; select-next has two entries. */
export const DIAL_LAYOUT: Record<DialAction, Rect[]>;

/** Angle step (degrees) for one zoom-step at the dial, and clamp helpers re-exported for convenience. */
export const ZOOM_STEP_FACTOR: number; // multiplicative, matches onWheel's e.g. exp curve at one tick

export interface Rect { x: number; y: number; w: number; h: number }

/** Requirement 5.2/5.3: choose a corner or bottom-centre dial rect inside `bounds` that avoids
 *  `avoid` if possible, else the candidate with the smallest overlap area. Deterministic, pure. */
export function placeDial(bounds: Rect, dialSize: { w: number; h: number }, avoid: Rect): Rect;

/** Requirement 2.1: angular delta (degrees) of the pointer around the dial centre between two
 *  drag samples. Pure trig, reused instead of duplicating gestureDelta's angle math. */
export function ringAngleDelta(centre: { x: number; y: number }, from: { x: number; y: number }, to: { x: number; y: number }): number;
```

`dialEffect` is the single source of truth mapping a `DialAction` to a delta;
`Stage3D.svelte`'s existing `arrangeKeyAction`-driven keyboard path and the new
dial path both resolve to the same `{dx,dz}`/`{deg}`/zoom-or-orbit deltas, so
Requirement 1.11 holds by construction once Property 5 (below) pins the table
to the same constants (`MOVE_STEP`, `ROTATE_STEP`) `arrange.ts` already uses.

### `StageHandle` additions (`src/lib/stage/scene.ts`)

```ts
export interface StageHandle {
  // ...existing members unchanged...

  /** Applies one Dial_Action's effect to the Selected_Item/camera, using the same
   *  code paths as moveSelected/rotateSelected/selectNext/resetLayout (Requirement 1.11).
   *  A no-op when the action is disabled for the current selection (Requirement 3.3). */
  applyDialAction(action: DialAction): void;

  /** Generalises rotateSelected for the Dial_Ring: live rotation while dragging
   *  (commit=false, no snap) and the final snap-and-commit on release (commit=true).
   *  Ignored for a Dancer selection (Requirement 2.3). */
  rotateBy(deltaDeg: number, opts?: { commit?: boolean }): void;

  /** Screen-space rect (CSS px) of every Target and of the current Selected_Item's
   *  group, used by label-layout.ts and dial.ts's placeDial. Superset of labelPositions. */
  labelRects(): { targetId: string; rect: { x: number; y: number; w: number; h: number } }[];
}
```

`applyDialAction` is implemented as a small dispatch over `dialEffect(action)`
plus the existing `moveSelected`, `rotateSelected`, `selectNext`, `resetLayout`,
and the existing `view = orbitClamp(...)` / `updateCamera()` / `commitView()`
calls already used by `onWheel` and the orbit gesture — no new placement or
clamping logic is introduced in `scene.ts`; it only wires `dial.ts`'s table to
code paths that already exist and are already covered by `arrange.ts`'s own
property tests (e.g. Property 49/50/52/53/56 in the existing suite).

`rotateBy` factors the body of `rotateSelected` into "apply raw delta" (used
during a ring drag, mirroring the existing `spin` gesture's live update) and
"snap + commit" (used on release, mirroring the existing `twist`-gesture-up
path), so `ArrangeDial.svelte`'s ring drag reuses the same snap/commit/no-op
semantics the mouse-driven `spin` gesture already uses.

### `src/lib/stage/notation.ts` (new, pure)

```ts
import type { ZoneKind } from '../instruments';

/** Nearest equal-tempered note name with octave, A4 = 440 Hz, sharp spelling (e.g. "F#4").
 *  Returns null for freqHz that is not a finite number > 0 (Requirement 6.7). */
export function noteName(freqHz: number | undefined): string | null;

/** `noteName` prefixed with the TBC/approximate marker for the visible label (Requirement 6.3). */
export function noteLabel(freqHz: number | undefined): string | null; // `≈${noteName}` or null

/** Accessible description suffix stating the name is an approximate, unverified reference. */
export const NOTE_TBC_DESCRIPTION: string; // looked up as an i18n key by the caller, this is the key name

/** Distinct, stable glyph per drum zone (Requirement 6.5) and the ensaasi Target (Requirement 6.6). */
export function zoneGlyph(zone: ZoneKind): string | null; // centre/edge -> glyph, else null
export const SHAKER_GLYPH: string;

/** Range label for a merged sticker, e.g. "C4–E4" (Requirement 9.3). Falls back to a single
 *  name when both ends are equal or either is null. */
export function noteRangeLabel(lowFreqHz: number | undefined, highFreqHz: number | undefined): string | null;
```

`noteName` is the only place equal-tempered math is computed:
`n = round(12 * log2(freqHz / 440))`, `midi = n + 69`,
`name = SHARP_NAMES[midi % 12] + octave(midi)`, with `octave = floor(midi/12) - 1`
(C4 convention, A4 = midi 69). This satisfies Requirement 6.8 by construction
since rounding to the nearest semitone is at most 50 cents away from any input
frequency within the octave; Property 1 below checks this numerically rather
than trusting the derivation alone.

### `src/lib/stage/label-layout.ts` (new, pure)

```ts
export interface TargetRect { targetId: string; freqHz?: number; zone?: ZoneKind; key?: string; rect: { x: number; y: number; w: number; h: number } }

export const MIN_STICKER_PX = 10; // font-size floor (readable minimum)
export const MAX_STICKER_PX = 16; // font-size ceiling; MIN_STICKER_PX < MAX_STICKER_PX
export const MIN_TARGET_PX = 18;  // smallest on-screen target (shorter side) that gets its own sticker; smaller ones are hidden or merged
export const KEY_BADGE_RATIO = 0.65; // Key_Badge font size = primary * this ratio (Requirement 7.3)

export interface StickerPlacement {
  /** One or more merged targetIds; length 1 unless merged. */
  targetIds: string[];
  rect: { x: number; y: number; w: number; h: number };
  text: string; // noteLabel/zoneGlyph/SHAKER_GLYPH/range, as appropriate
  fontPx: number;
  keyBadge?: string; // present only when Likely_Keyboard and a key is assigned (Requirement 7.1/7.2)
  keyBadgeFontPx?: number;
}

/** Deterministic (Requirement 9.4): same `targets` input (by value) always yields the same output.
 *  Hides or merges Targets below MIN_TARGET_PX (Requirement 9.2/9.3), guarantees no two returned
 *  rects overlap (Requirement 9.1) and returns at most targets.length entries (Requirement 9.5). */
export function layoutLabels(
  targets: readonly TargetRect[],
  opts: { likelyKeyboard: boolean; keyLabelOf: (targetId: string) => string | undefined },
): StickerPlacement[];
```

`layoutLabels` runs in three deterministic passes, each operating on the input
sorted by a stable key (`targetId`) so iteration order never affects the
result:

1. **Size & content**: for each target, compute `fontPx` from its rect's
   shorter side (clamped to `[MIN_STICKER_PX, MAX_STICKER_PX]`, scaled
   linearly in between — Requirement 8.3) and `text` from `notation.ts`. A
   target whose rect is smaller than `MIN_TARGET_PX` on either axis is
   flagged `tooSmall`.
2. **Merge**: `tooSmall` targets are grouped with their nearest visible
   neighbour (by rect centre distance) into one merged entry per group, using
   `noteRangeLabel` for pitched members; a `tooSmall` target with no neighbour
   within a fixed radius is dropped (hidden), satisfying Requirement 9.2's
   "hide or merge" without ever producing a sticker smaller than the floor.
3. **Collision resolution**: remaining candidates are placed in a fixed
   deterministic order (sorted by rect `y` then `x`); each candidate is kept
   only if its rect does not overlap any already-kept rect, otherwise it is
   dropped. This greedy pass is what makes Requirement 9.1 (no overlaps) and
   9.6 (identical-position inputs collapse to one visible sticker) hold for
   any input, including degenerate ones.

Because step 3 only ever drops candidates, the output length is bounded by the
input length after merging (Requirement 9.5), and because every step is a pure
function of its sorted input, two calls with the same `targets` value produce
identical output (Requirement 9.4).

### `src/lib/stage/small-screen.ts` (new, pure)

Supports Small_Screen_Play (Requirement 10): `MIN_TOUCH_PX = 44`, `isSmallScreen(width)`
(320 to 700 inclusive), `zoomToReach(minTargetPx, currentZoom)` returning
`{ zoom, reachable }` clamped to `ZOOM_MIN`..`ZOOM_MAX`, and `hitAreasOverlap(rects)`.
`StageHandle` gains a Stage_Zoom_Assist method built on `zoomToReach`, and `Stage3D.svelte`
shows an assist button on a Small_Screen when any Target is under `MIN_TOUCH_PX`.

### `src/lib/views/ArrangeDial.svelte` (new)

A compact control with a fixed size of `DIAL_SIZE = { w: 208, h: 260 }` CSS px
(exported from `dial.ts`, used by `placeDial` and by the component), absolutely
positioned via `placeDial` using `stage.labelRects()` for the Selected_Item's
rect and the Stage host's bounding rect. It fits the 320 x 568
Small_Reference_Viewport with room to spare. A single ring of 16 segments at
44 px does not fit: it needs a ring circumference of at least 704 px, a
diameter of about 224 px, which leaves no usable space on a 320 px screen. The
layout is therefore split in two parts, all targets at least 44 x 44 px:

- **Round part, 208 x 208 px**, centre `C`:
  - *Inner D-pad*: move-left, move-right, move-up, move-down as 44 px targets at
    radius 44 px from `C` (left/right/up/down). The centre is an empty 44 px
    hub showing the selected item's icon (not a button).
  - *Primary ring*: 8 targets of 44 px at radius 82 px, at angles 22.5 + 45k
    degrees: rotate-left, rotate-right, zoom-in, zoom-out, orbit-left,
    orbit-right, orbit-up, orbit-down. At 22.5 degrees of offset the ring
    targets clear the D-pad arms by about 44.7 px (centre to centre) and each
    other by 62.8 px. Outer extent is 82 + 22 = 104 px, hence 208 px wide.
  - The `Dial_Ring` drag surface is the annulus between radius 60 and 104 px
    behind the ring targets. A drag that starts on a ring target still
    activates that target on a click, and a drag that starts in the gaps rotates.
- **Secondary row, 4 pills of 48 x 44 px with 4 px gaps (204 px wide), 8 px below
  the round part**: select-previous, select-next, reset-layout, done. Total
  height is 208 + 8 + 44 = 260 px.

Each of the 16 Dial_Actions has exactly one target. Props:

```ts
interface Props {
  arranging: boolean;         // Requirement 1.1/1.2: dial renders only while true
  selectedIsDancer: boolean;  // Requirement 3.1/3.2
  tr: (key: string) => string;
  reducedMotion: boolean;     // Requirement 4.5
  onAction: (action: DialAction) => void;
  onRingDrag: (deltaDeg: number, opts: { commit: boolean }) => void;
  stageRect: { x: number; y: number; w: number; h: number };
  selectedRect: { x: number; y: number; w: number; h: number } | null;
}
```

Each target is a `<button>` positioned by absolute `left/top` from a constant
table `DIAL_LAYOUT: Record<DialAction, {x,y,w,h}[]>` in `dial.ts` (pure, so
the sizes and the 44 px minimum are unit-testable), each at least
`Min_Touch_Size` on both axes (Requirement 4.1), with `aria-label={tr('dial.' + action)}`
(Requirement 4.2) and `aria-disabled` plus a dimmed class when
`isDisabledFor(action, selectedIsDancer)` is true (Requirement 3.1). Buttons
are real `<button>` elements so Tab/Enter/Space and mouse/touch activation
(Requirements 4.3/4.4) come from native semantics, not bespoke key handling.
The outer ring is a drag surface (`pointerdown`/`pointermove`/`pointerup`)
that calls `ringAngleDelta` each move and `onRingDrag(delta, {commit:false})`,
then `onRingDrag(finalDelta, {commit:true})` on release; it is rendered with
`aria-disabled` and a dimmed style, and ignores pointer events, when
`selectedIsDancer` (Requirement 2.3, 3.1). Show/hide uses a CSS class toggle
with `transition: none` under `reducedMotion` (Requirement 4.5) — no new
animation library, consistent with the existing `.still` class pattern used
in `InstrumentPicker.svelte` and `Stage3D.svelte`.

### `Stage3D.svelte` changes

- New `arrangeDialAction(a: DialAction)` handler calling
  `stage?.applyDialAction(a)`, and for `'done'` also setting `arranging = false`
  (mirrors the existing banner "Done" button).
- `<ArrangeDial>` replaces the current `.arrange-bar` rotate-left/rotate-right
  buttons; the existing `.arrange-banner`/help text and selected-item chip are
  kept as-is (they are not Dial_Segments).
- A new `<div class="stickers">` overlay, siblings of the existing `.labels`
  Key_Badge overlay, rendered from `layoutLabels(stage.labelRects(), {...})`
  recomputed in the same `refreshLabels`-style effect already wired to
  `onRefit`, resize, and layout-commit (Requirement 8.4), reusing the existing
  `ResizeObserver`/`onRefit` plumbing instead of adding new listeners. Each
  sticker `<span>` carries `pointer-events: none` (Requirement 8.5), matching
  the existing `.key-label` rule, and stays upright because it is plain 2D
  absolutely-positioned HTML with no CSS transform tied to the 3D camera
  (Requirement 8.2). The existing Key_Badge-only `.key-label` spans are
  superseded by `StickerPlacement.keyBadge` and can be folded into the same
  overlay markup to avoid shipping two overlapping label systems; the merge is
  an implementation detail of Stage3D.svelte and does not change any public
  interface.
- `Likely_Keyboard` is computed once per mount as
  `matchMedia('(pointer: fine)').matches || [...keyed.values()].length > 0`
  and passed into `layoutLabels`'s `opts.likelyKeyboard` (Requirement 7.1/7.2).

### `data/i18n.json` / `src/lib/i18n.ts`

`data/i18n.json`'s `en` table grows to cover every string currently hardcoded
in the `UI_Component_Set` components (About, Learn speed/chip/hint labels,
RecordBar, TakePanel, LoopPanel, TapToStart, FallbackView group/aria labels,
GhostDancer, SettingsDrawer fieldset legends not yet keyed) plus the new
`dial.*` and `arrange.ring*` keys this feature introduces. `lg` grows to one
entry per `en` key, each a TBC draft per the culture-and-ethics steering. The
existing `status: "TBC"` and `todo: "TODO(cultural-review)..."` fields are kept
(Requirement 12.2/12.3, already satisfied today and left unchanged).

`i18n.ts`'s `t()` function is unchanged (its fallback chain already satisfies
Requirement 12.6); only the dictionary content grows, and `App.svelte` gains:

```ts
$effect(() => {
  document.documentElement.lang = settings.locale; // Requirement 11.2
});
```

placed next to the existing `saveSettings` effect, so the locale persists via
the same on-device `Settings` object (Requirement 11.6) already saved by
`saveSettings`/`loadSettings` with no network call (consistent with the
existing `no-network.test.ts` guard).

### `src/lib/ui/cards.ts` / `InstrumentPicker.svelte`

```ts
/** Requirement 13.1/13.2: when locale is not 'en', shows the Local_Name (instrument.<id> looked
 *  up in that locale) as primary and the English name as a smaller secondary line; when locale
 *  is 'en', behaves exactly as today (single English name + existing subtitle). Pure view-model,
 *  no DOM. */
export function nameDisplay(
  tr: (key: string) => string,
  labelKey: string,
  locale: Locale,
): { primary: string; secondary: string | null };
```

`nameDisplay` looks up `tr(labelKey)` for the active locale as `primary` and,
only when `locale !== 'en'`, also looks up the English form via a second
lookup against the `en` table (exposed from `i18n.ts` as `tEn(key)`, a one-line
helper reading `dictionary.en[key] ?? key`) as `secondary`; when `locale ===
'en'`, `secondary` is `null` and `InstrumentPicker.svelte` renders exactly its
current single-name markup plus the existing subtitle. `InstrumentPicker.svelte`
calls `nameDisplay` once per card/chip and renders `secondary` in a `<small>`
under `primary` when non-null, with no change to disabled/active/limit logic.

## Data Models

```ts
// stage/dial.ts
type DialAction = /* 16-member union, see above */;
interface DialEffect { move?; rotate?; zoom?; orbit?; cycle?; reset?; done? }
interface Rect { x: number; y: number; w: number; h: number }

// stage/notation.ts
type NoteName = string; // e.g. "F#4", validated by regex in tests, not a branded type to avoid overhead

// stage/label-layout.ts
interface TargetRect { targetId: string; freqHz?: number; zone?: ZoneKind; key?: string; rect: Rect }
interface StickerPlacement { targetIds: string[]; rect: Rect; text: string; fontPx: number; keyBadge?: string; keyBadgeFontPx?: number }

// i18n.ts (unchanged shape, grown content)
type Dict = Record<Locale, Record<string, string>>;
```

No new persisted data model is introduced: `Settings.layout` and
`Settings.locale` already exist and are reused as-is.

## Error Handling

- `noteName`/`noteLabel`/`zoneGlyph`/`noteRangeLabel` never throw: non-finite
  or out-of-domain input (Requirement 6.7) returns `null`, matching the
  existing `arrange.ts` convention (`normaliseDeg`, `orbitClamp`, `parseLayout`
  all treat non-finite input as "use the default" rather than throwing).
- `layoutLabels` never throws: a target with a degenerate rect (zero or
  negative width/height, non-finite coordinates) is treated as `tooSmall` and
  only ever hidden or merged, never passed through as a zero-size visible
  sticker.
- `dialEffect`/`applyDialAction`: an unknown or disabled action is a no-op
  (Requirement 3.3), not an error — `applyDialAction` checks
  `isDisabledFor(action, isDancer)` before dispatching, exactly mirroring how
  `Stage3D.svelte`'s `regionKey` already ignores keyboard actions that do not
  apply (e.g. arrow keys with no selection).
- `placeDial`: when `bounds` is degenerate (zero width/height), it returns the
  first candidate clamped into `bounds` rather than `NaN` coordinates, keeping
  the Arrange_Dial from disappearing off-screen on a mis-measured host.
- i18n: unchanged fallback chain (`t()` already never throws and always
  returns a string, per the existing `i18n.p17.test.ts` property).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Note name is within 50 cents of the input frequency

For any finite `freqHz` from 16 Hz to 8000 Hz, the frequency implied by
`noteName(freqHz)` under A4 = 440 Hz equal temperament is within 50 cents of
`freqHz`.

**Validates: Requirements 6.1, 6.8, 17.1**

### Property 2: Note name format is sharp-spelled with an octave number

For any finite `freqHz` greater than 0, `noteName(freqHz)` is either `null` or
matches the pattern of a note letter A–G, an optional `#`, and an integer
octave (for example `F#4`), never a flat spelling.

**Validates: Requirements 6.2**

### Property 3: No note name for non-finite or non-positive frequency

For any `freqHz` value that is not a finite number greater than 0 (including
`NaN`, `Infinity`, `0`, and negative numbers), `noteName(freqHz)` and
`noteLabel(freqHz)` are both `null`.

**Validates: Requirements 6.7**

### Property 4: Visible note label is marked approximate and the glyph is zone-distinct

For any finite `freqHz` greater than 0, `noteLabel(freqHz)` starts with the
`≈` prefix; and for the two drum zones, `zoneGlyph('centre')` and
`zoneGlyph('edge')` are both non-null and different from each other.

**Validates: Requirements 6.3, 6.5**

### Property 5: Dial action effects match the keyboard mapping exactly

For any `DialAction` that has a keyboard equivalent (every move, rotate,
select-next/previous action), `dialEffect(action)` produces the same
`{dx,dz}`, `{deg}`, or cycle `dir` as `arrangeKeyAction` produces for the
corresponding key code, using the same `MOVE_STEP`/`ROTATE_STEP` constants.

**Validates: Requirements 1.4, 1.5, 1.8, 1.11**

### Property 6: Zoom and orbit dial actions stay within their clamped ranges

For any starting `CameraView` and any zoom or orbit `DialAction`, applying the
action's effect through `orbitClamp` yields a zoom in `[ZOOM_MIN, ZOOM_MAX]`,
a yaw in `[-YAW_MAX, YAW_MAX]`, and a pitch in `[PITCH_MIN, PITCH_MAX]`.

**Validates: Requirements 1.6, 1.7**

### Property 7: Dancer selection disables exactly the rotation controls

For any selection kind (instrument or Dancer), `isDisabledFor(action, isDancer)`
is true for exactly `rotate-left`, `rotate-right`, and `'ring'` when `isDancer`
is true, and false for every action (including those three) when `isDancer` is
false.

**Validates: Requirements 3.1, 3.2**

### Property 8: Disabled dial actions and dancer ring drags are no-ops

For any `Layout`/`CameraView` pair and any disabled `DialAction` applied while
a Dancer is selected, the resulting `Layout` and `CameraView` are unchanged;
and for any ring-drag angle delta applied while a Dancer is selected, the
Dancer's position is unchanged.

**Validates: Requirements 2.3, 3.3**

### Property 9: Ring drag rotates by the angular change of the pointer

For any dial centre and any two pointer samples around it, rotating a
Selected_Item (not a Dancer) by `ringAngleDelta(centre, from, to)` changes its
`rotY` by that same angle, modulo a full turn.

**Validates: Requirements 2.1**

### Property 10: Dial placement avoids the selected item when possible, else minimizes overlap

For any Stage bounds, dial size, and Selected_Item rect, `placeDial` returns a
rect among the four corners and the bottom-edge-centre candidates that is
fully inside the bounds; if any candidate does not overlap the Selected_Item's
rect, the returned rect is one of the non-overlapping candidates; otherwise
the returned rect's overlap area with the Selected_Item's rect is less than or
equal to every other candidate's overlap area.

**Validates: Requirements 5.1, 5.2, 5.3**

### Property 11: Label layout never produces overlapping or excess visible stickers

For any set of input Target screen rectangles, `layoutLabels` returns a set of
visible stickers whose rectangles are pairwise non-overlapping, and whose
count never exceeds the number of input Targets.

**Validates: Requirements 9.1, 9.5, 9.6**

### Property 12: Label layout is deterministic

For any set of input Target screen rectangles (in any order), calling
`layoutLabels` twice with the same values produces deeply equal results, and
permuting the input order does not change the resulting set of stickers.

**Validates: Requirements 9.4**

### Property 13: Small targets are hidden or merged, never shown undersized

For any Target whose screen rectangle is smaller than `MIN_TARGET_PX` on
either axis, `layoutLabels`'s output either excludes that Target entirely or
includes it only as part of a `StickerPlacement` whose `targetIds` has more
than one entry.

**Validates: Requirements 9.2**

### Property 14: Merged sticker text is the note range of its members

For any group of pitched Targets that `layoutLabels` merges into one
`StickerPlacement`, that placement's `text` equals
`noteRangeLabel(min freqHz, max freqHz)` of the merged members.

**Validates: Requirements 9.3**

### Property 15: Sticker font size is clamped and grows with target size

For any Target screen rectangle, the `fontPx` that `layoutLabels` assigns it
lies in `[MIN_STICKER_PX, MAX_STICKER_PX]`, and for any two Targets, the one
with the larger rectangle (by shorter side) never receives a smaller `fontPx`.

**Validates: Requirements 8.3**

### Property 16: Key badge presence matches Likely_Keyboard and key assignment

For any Target and any `likelyKeyboard` flag, `layoutLabels`'s output includes
a `keyBadge` for that Target's sticker if and only if `likelyKeyboard` is true
and the Target has an assigned key; when present, `keyBadgeFontPx` is strictly
less than that sticker's `fontPx`.

**Validates: Requirements 7.1, 7.2, 7.3**

### Property 17: Every English dictionary key has a non-empty Luganda value with matching placeholders

For any key in the `en` table of `data/i18n.json`, the `lg` table has a
non-empty value for that key, and the set of `{placeholder}` tokens in the
`lg` value equals the set of `{placeholder}` tokens in the `en` value.

**Validates: Requirements 12.1, 12.4, 12.5, 17.4**

### Property 18: Locale change touches only the locale field

For any `Settings` value and any new `Locale`, applying the locale-change edit
(`edit.locale`) yields a `Settings` value that is deeply equal to the input in
every field except `locale`, in particular leaving `layout` (Arrange_Mode
state) unchanged.

**Validates: Requirements 11.5**

### Property 19: Locale persists across a save/load round trip

For any `Locale`, saving a `Settings` value with that locale and then loading
it back yields the same `locale`, with no network call made during either
operation.

**Validates: Requirements 11.6**

### Property 20: Instrument name display matches the active locale

For any picker entry and any `Locale`, `nameDisplay` returns a `secondary`
name that is `null` when the locale is `en`, and returns the English name as
`secondary` (with the Local_Name as `primary`) when the locale is not `en`.

**Validates: Requirements 13.1, 13.2**

## Testing Strategy

**Unit tests** (example-based, next to each module):
- `stage/dial.ts`: `DIAL_ACTIONS` has exactly 16 members, one per named action
  (Requirement 1.3); `dialEffect('reset-layout')`/`dialEffect('done')` return
  `{reset:true}`/`{done:true}` respectively (Requirements 1.9, 1.10); every
  `DialAction` has a corresponding `dial.<action>` key in `data/i18n.json`'s
  `en` table (Requirement 4.2); every `DIAL_LAYOUT` rect is at least 44 x 44
  px, lies inside `DIAL_SIZE`, and no two rects overlap (Requirements 4.1,
  5.1); `DIAL_SIZE` fits 320 x 568.
- `stage/notation.ts`: `zoneGlyph('ensaasi' as any)` style direct checks for
  the fixed `SHAKER_GLYPH` constant (Requirement 6.6); a handful of known
  frequency-to-name pairs (A4=440→"A4", C4≈261.63→"C4").
- `stage/scene.ts` (extends existing `stage-scene.test.ts`): `applyDialAction`
  dispatches to the same effect as the keyboard path for a sample of actions;
  `rotateBy(..., {commit:false})` updates live without calling
  `onLayoutChange`, and `{commit:true}` snaps and calls it once (mirrors the
  existing `spin`/`twist` gesture tests); recompute of `labelRects()`/stickers
  on resize, refit, and layout commit (Requirement 5.4, 8.4, 10.4).
- `App.svelte`/`i18n.ts`: `document.documentElement.lang` follows
  `settings.locale` (Requirement 11.2); `data/i18n.json` has `status: "TBC"`
  and a `TODO(cultural-review)` field (Requirements 12.2, 12.3); About screen
  renders its draft-Luganda note and lists Note_Names/Zone_Glyphs/Luganda
  strings as TBC data (Requirement 14.1, 14.2).
- `docs/`: a short note is added explaining the earlier ~8-key `lg` table and
  that this feature moves `UI_Component_Set` strings into the dictionary
  (Requirement 15.1, 15.2) — a documentation deliverable, not a test.

**Property tests** (`<module>.pNN.test.ts`, fast-check, `numRuns: 100`,
tagged `Feature: arrange-dial-notation-i18n, Property N: <title>`):
Properties 1–20 above, each placed next to its module
(`stage/notation.pNN.test.ts` for 1–4, `stage/dial.pNN.test.ts` for 5, 6, 7, 9
and 10, `stage/scene.p08.test.ts` for 8, `stage/label-layout.pNN.test.ts` for
11–16, `i18n-keys.p17.test.ts` for 17 (`i18n.p17.test.ts` already exists for an
older spec), `ui/drawer.p18.test.ts` for 18, `settings.p19.test.ts` for 19,
`ui/cards.p20.test.ts` for 20).

Both kinds are necessary: unit tests pin down the fixed catalogues (16
actions, the two fixed glyphs, the fixed TBC/status fields) that property
tests would either trivialize or need awkward generators for; property tests
cover the combinatorial input spaces (arbitrary frequencies, arbitrary rect
sets, arbitrary Settings/Locale pairs) where hand-picked examples would miss
edge cases such as all-identical rects (Property 11) or placeholder-token
mismatches buried in a 100-key dictionary (Property 17).
