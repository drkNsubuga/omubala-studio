# Design Document: Omubala Studio

## Overview

Omubala Studio is a Svelte 5 + Vite PWA that lets a user tap six on-screen
Core_Instruments (drums, xylophone, flute, adungu, akogo, enkwanzi), hear
synthesized Web Audio sound, follow JSON-defined Learn Mode lessons, and
record/share their playing. All timing, voice, size, and tuning-count
limits referenced below are defined once in `.kiro/steering/tech.md`
(`Budget`, `Reference_Device`, voice limit, tolerance windows, xylophone
key count 8..49) and imported as constants — this design does not
redefine them. Future_Instruments (endongo, endingidi, ennanga,
sekitulege, ensaasi/endege, agwara/amakondeere) appear only as a list on
the About screen and have no Stage.

A later iteration (Requirements 10 to 14) adds: modal drum synthesis with a
distinct engalabi, two-hand physical-key play, an Active_Set of up to three
instruments, a Groove_Analyzer driving a Ghost_Dancer and synthesised
Background_Singers, and a three.js Stage replacing the CSS 3D Stage. Existing
Properties 1 to 23 keep their numbers; Properties 8 and 19 are amended
(see them below) and new Properties start at 24. Every new behaviour that can
be tested is a small pure function; Web Audio, three.js and canvas code only
wire those functions to the platform.

A third iteration (Requirements 15 to 18) replaces the canvas stick-figure
dancer in the 3D Stage with rigged, animated Quaternius characters, adds a
build-time asset pipeline, frames the camera from the instruments' bounding
box so the instruments fill the screen, adds playful touches (hit sparks, beat
lights, instrument cards, a settings drawer), and adds a Devpost submission
sync hook. New Properties start at 36. Property 35 is amended (its spacing
rule was the cause of the large gaps between instruments). Properties 31 and
34 still hold, because `dancerAlpha` and `dancerFrame` keep driving fade and
glow brightness for the 3D characters as well.

A fourth iteration (Requirements 19 to 22) answers feedback from a 465 px wide
portrait phone: a one-screen Compact_Layout with a chip strip and a sticky
record bar, `layoutSlots(count, aspect)` that stacks instruments in a column in
portrait so they keep their size, adungu strings drawn as thin tubes with a
smooth neck and a short vibration, and an Arrange mode with move, rotate, orbit,
zoom, reset, keyboard control, and persistence. New Properties start at 49.
Properties 35 and 39 are amended (see "Iteration 4" below). The 70% size claim
first proposed for Requirement 20 is replaced by the measured Size_Floor table,
see "Instrument size by aspect ratio".

### Design decisions for the Requirements 15 to 18 iteration

| Decision | Choice | Why |
|---|---|---|
| Dancer rendering | Skinned glTF characters inside the existing three.js scene, not a second canvas | One WebGL context on a mid-range phone, correct depth against the instruments, one render loop to cap. |
| Character reuse | Two models (male, female) plus one shared animation file; extra group members are `SkeletonUtils.clone` copies with a different clip rank and phase offset | Keeps assets under 3 MB. Both characters share the Universal rig, so one clip set drives both. |
| Dance logic | Pure functions: `pickClip`, `playbackRate`, `placeDancers`; Three.js only applies their results | Testable without WebGL. |
| Clip metadata | `data/dancers.json` lists the kept clips with role and intensity. The asset script and the runtime read the same file | The role and intensity used for selection cannot drift from the clips that ship. |
| Look | `MeshStandardMaterial` patched with `onBeforeCompile` (dark body tint, base colour map kept, emissive fresnel rim); fallback is a plain emissive transparent material | Spooky and respectful without a custom shader pipeline. |
| Dancer shadows | Dancers neither cast nor receive shadows; the shadow map updates only when instruments change | Saves a shadow pass per frame while the loop runs. |
| Render loop | Continuous only while a dancer is visible (`alpha > 0`) and motion is allowed; capped at 60 fps, 30 fps in battery saver or when slow | Skinned characters need a loop; the loop ends within 5 s of the last hit. |
| Camera | Fixed 40 degree vertical field of view, `fitCameraToBox` solves the distance; replaces `fovFor` | Framing follows the instruments, not a fixed distance. |
| Settings | One versioned `localStorage` record, pure `parseSettings`/`serialiseSettings` | One place for dancers, singers, motion, language, battery saver. |
| Fallback dancer | Existing canvas layer, redrawn as a filled rounded silhouette; shown only in the Fallback_View, on the lowest tier, or after asset failure | Keeps the dancer on devices that cannot run the 3D Stage. |

### Design decisions for the Requirements 10 to 14 iteration

| Decision | Choice | Why |
|---|---|---|
| `Target.key` | Becomes optional. `loadTargets` no longer assigns keys; `App.svelte` derives keyed Targets with `assignHandKeys` + `applyKeys` | Keys now depend on the Active_Set, which `loadTargets` does not know. Removing `KEY_POOL` is a deletion, so this is the smaller change versus passing the Active_Set into `loadTargets`. |
| Key identity | Physical `KeyboardEvent.code` (`KeyA`, `Digit1`, `Semicolon`) | Layout independent; no `Shift+`/`Alt+` combos, so both hands can chord. |
| Ghost_Dancer | 2D canvas layer behind the Stage and Fallback_View | Works in both views, costs no three.js bytes, and sits behind Targets (Req 14.9). |
| Key_Label on 3D Stage | HTML overlay | Crisp text, no texture or sprite code, easy to hide for surplus Targets. |
| Singer voices | Separate `VoicePool(2)` instance | Req 13.8 excludes them from the 16-voice limit. |
| Stage rendering | Render on demand | Saves battery on the Reference_Device. |

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      App Shell (Svelte)                   │
│  Router-less single view, mode = 'play' | 'learn' | 'about'│
└───────────────┬───────────────────────────┬───────────────┘
                │                           │
      ┌─────────▼─────────┐       ┌─────────▼─────────┐
      │   Instrument       │       │   Learn Mode       │
      │   Catalog (data)   │◄──────┤   Engine           │
      │  instruments.ts    │       │  lesson-engine.ts  │
      │  tunings.json      │       └─────────┬──────────┘
      └─────────┬─────────┘                 │
                │ Target[]                   │ scheduled events
      ┌─────────▼─────────┐       ┌─────────▼──────────┐
      │   Stage (3D)        │      │  Metronome/Clock    │
      │   or Fallback_View  │      │  (AudioContext time) │
      │  (view-mode.ts picks)│     └─────────┬──────────┘
      └─────────┬─────────┘                 │
                │ onTargetHit(id, pos?)       │
                └─────────────┬───────────────┘
                              ▼
                    ┌───────────────────┐
                    │    Sound_Engine     │
                    │  voice-pool.ts      │
                    │  synth/*.ts         │
                    └─────────┬──────────┘
                              │ masterGain (AudioNode)
                              ▼
                    ┌───────────────────┐
                    │     Recorder        │
                    │  MediaRecorder on   │
                    │  masterGain stream   │
                    └───────────────────┘
```

Supporting cross-cutting modules: `i18n.ts` (English/Luganda dictionary),
`device-tier.ts` (quality-tier detection), `budget-check` (build-time
script, not runtime).

Additions for Requirements 10 to 14 (all new files are listed in "New
modules" below):

```
 hits ──► Sound_Engine ──► hit log (4 s) ──► analyzeGroove ──► { bpm, energy, isDrumGroove, idle }
              │                                     │                    │
              │ masterGain ◄── singers.ts ◄── scheduleResponse           └──► dancerView ──► Ghost_Dancer canvas
              ▼                 (VoicePool(2))
          Recorder
 App: Active_Set (picker.ts) ──► assignHandKeys ──► keyed Targets ──► Stage (three.js) | Fallback_View
```

## Components and Interfaces

### Instrument Catalog (`src/lib/instruments.ts`, `data/tunings.json`)

```typescript
export type ZoneKind =
  'centre' | 'edge' | 'key' | 'hole' | 'string' | 'tine' | 'pipe';

export interface Target {
  id: string;            // e.g. "drum-low-centre"
  instrumentId: string;  // e.g. "drum-low"
  zone: ZoneKind;
  freqHz?: number;       // pitched Targets: xylophone key, adungu string, akogo tine, enkwanzi pipe
  label: string;         // accessible label, Requirement 7.2
  key?: string;          // physical key code (KeyboardEvent.code), set by applyKeys; absent = keyless, Req 7.3, 11.7
  hand?: 'left' | 'right'; // Hand_Zone of `key`, set together with `key`, Req 11.1
}

export interface TuningEntry {
  instrumentId: string; // drum-low|drum-mid|drum-high|xylophone|flute|adungu|akogo|enkwanzi
  name: string;
  status: 'confirmed' | 'TBC';
  // pitched instruments: xylophone keys, adungu strings, akogo tines, enkwanzi pipes
  keys?: { freqHz: number; name: string }[];
}

// Limits imported from steering/tech.md (not redefined here).
export const XYLOPHONE_MIN_KEYS = 8;
export const XYLOPHONE_MAX_KEYS = 49;

export interface TuningError {
  instrumentId: string;  // 'xylophone'
  keyCount: number;
  reason: string;        // names the instrument and keyCount, Req 2.7
}

export interface LoadTargetsResult {
  targets: Target[];     // Targets of every valid instrument
  errors: TuningError[]; // one per rejected instrument, Req 2.7, 2.14
}

export function loadTargets(tuning: TuningEntry[]): LoadTargetsResult;
```

Amendment for Requirement 2.1 (four drums): `DRUM_IDS` becomes
`['drum-low', 'drum-mid', 'drum-high', 'drum-engalabi']`, so `loadTargets`
emits `drum-engalabi-centre` and `drum-engalabi-edge` alongside the three
engoma pairs. The `drum-` prefix rule in `picker.ts` (`belongs`) already
groups it under the `drums` picker entry. `tunings.json` gains a
`drum-engalabi` entry with `status: "TBC"` (it has no `keys`; drum pitch
lives in `data/drums.json`). The `KEY_BASE`/`KEY_POOL` constants and the
`key: KEY_POOL[i] ?? ...` assignment are deleted; `loadTargets` returns
Targets without `key`.

```typescript
export function tbcInstrumentIds(tuning: TuningEntry[]): string[]; // Req 2.5, 8.1
export const FUTURE_INSTRUMENTS: readonly string[]; // About screen list only, Req 8.5
```

`loadTargets` is pure and never throws: it derives the full `Target[]`
catalog (drums, xylophone keys, flute holes, adungu strings, akogo tines,
enkwanzi pipes) from static drum/flute shape data plus the loaded
`tuning` array, so editing `tunings.json` changes the catalog without a
source change (Requirement 2.2, 2.6, 2.8–2.10). Results are per
instrument. If the xylophone entry's key count is `< XYLOPHONE_MIN_KEYS`
or `> XYLOPHONE_MAX_KEYS`, no xylophone Targets are produced and one
`{ instrumentId: 'xylophone', keyCount, reason }` entry is added to
`errors` (the `reason` text names both; Requirement 2.7). Targets for the
other five instruments are still returned, and no substitute xylophone
tuning is applied (Requirement 2.14). The Instrument_Picker disables the
xylophone when `errors` contains it and displays `reason`; the build/data
check also logs it.
`FUTURE_INSTRUMENTS` feeds the About screen only; no `Target` or Stage
exists for them (Requirement 8.5).

### View Mode (`src/lib/view-mode.ts`)

```typescript
export type Tier = 'low' | 'mid' | 'high';
export type ViewMode = 'stage3d' | 'fallback';

export function classifyTier(info: {
  cores: number; hasWebGL2: boolean; deviceMemoryGb?: number;
}): Tier;

export function chooseViewMode(tier: Tier, webglAvailable: boolean): ViewMode;
```

`chooseViewMode` is the pure decision point for Requirement 1.5 and 1.6:
`fallback` whenever `tier === 'low'` or `!webglAvailable`, else `stage3d`.
The Fallback_View Svelte component and the Stage (3D) component both
render from the same `Target[]`, so Target parity (1.5) is structural, not
duplicated data.

### Sound_Engine (`src/lib/audio/voice-pool.ts`, `src/lib/audio/synth/*.ts`)

```typescript
export const MAX_VOICES = 16; // from steering/tech.md

export interface Voice {
  id: string;        // matches Target.id
  startedAt: number;  // AudioContext.currentTime at trigger
  stop(releaseMs?: number): void;
}

export class VoicePool {
  private active: Voice[] = [];
  trigger(targetId: string, factory: () => Voice): Voice; // Req 1.2, 1.3, 3.4
  get activeVoices(): readonly Voice[];
}

// drumParams(zone) is superseded by modeGains(params, zone), see "Drum modal synthesis".

export function pickShareAction(supportsShareFiles: boolean): 'share' | 'download'; // Req 5.3/5.4
```

`VoicePool.trigger` enforces `MAX_VOICES`: if adding a voice would exceed
the limit, it calls `stop(releaseFadeMs)` on the oldest voice (by
`startedAt`) before appending the new one (Requirement 3.4). Triggering
several targets in the same tick (one `trigger` call per target id) covers
simultaneous touch (Requirement 1.3): each touched Target id yields one
active voice, up to the limit.

Drum zone (`centre`/`edge`) now maps to distinct mode weightings via
`modeGains` (Requirements 3.3, 10.2, 10.3). The old `drumParams`
(noise mix and filter cutoff) is removed; the noise burst is replaced by
the optional Rattle_Layer.

Synthesis is shared by instrument family, with no audio files
(Requirement 3.1):

- `synth/pluck.ts`: one plucked-string synth (short noise burst into a
  decaying oscillator/filter) used by adungu strings and akogo tines,
  parameterized by `freqHz` and a per-instrument decay/brightness preset.
- `synth/held-pipe.ts`: one held-pipe synth (breathy oscillator with
  gain gate) used by flute holes and enkwanzi pipes, parameterized by
  `freqHz` and a per-instrument breath-noise preset.
- `synth/drum.ts` and `synth/xylophone.ts` remain separate.

Held-note sustain (flute holes, Requirement 2.4; enkwanzi pipes,
Requirement 2.11) is modeled as a gate: `factory()` opens the gate node
at trigger time and the Stage only calls `stop()` on pointer/key
release, so the note's gain stays open for the entire hold — there is no
timer that closes it early. Plucked voices (adungu, akogo) decay on their
own and are not gated.

AudioContext resume (Requirement 3.5) is a tiny reducer, testable without a
real `AudioContext`:

```typescript
export type AudioCtxState = 'suspended' | 'running';
export function nextAudioState(
  current: AudioCtxState, event: 'gesture' | 'suspend'
): AudioCtxState; // gesture while suspended -> running
```

### Learn Mode Engine (`src/lib/lessons/`)

```typescript
export interface LessonEvent { atMs: number; targetId: string; }
export interface Lesson { id: string; instrumentId: string; status: 'TBC' | 'confirmed'; events: LessonEvent[]; }

export type LoadResult =
  | { ok: true; lesson: Lesson }
  | { ok: false; file: string; reason: string }; // Req 4.6

export function parseLesson(file: string, json: unknown): LoadResult; // Req 4.1, 4.6

export type HitGrade = 'perfect' | 'good' | 'miss';
export const PERFECT_MS = 60;  // from steering/tech.md
export const GOOD_MS = 150;    // from steering/tech.md

export function classifyHit(deltaMs: number): HitGrade; // Req 4.4

export interface ScoreSummary { perfect: number; good: number; miss: number; total: number; }
export function summarize(grades: HitGrade[]): ScoreSummary; // Req 4.5
```

`parseLesson` validates shape (array of `{atMs: number, targetId: string}`
sorted or sortable, non-empty) and returns a tagged union instead of
throwing, so the caller can skip the lesson and show `reason` + `file`
(Requirement 4.6) without a try/catch at the UI layer.

### Recorder (`src/lib/recorder.ts`)

Wraps `MediaRecorder` over a `MediaStreamDestination` connected from the
Sound_Engine's master gain node. `pickShareAction` (above) is the pure
decision used by the UI to choose the Web Share API path or a download
`<a>` fallback (Requirement 5.3, 5.4). *Amended in Iteration 5:* the module is
unchanged; the Session owns the Recorder, Play replays the Take's Note_Events
instead of the Blob (Requirement 5.2 amended), and Share and Download export the
Blob captured with the Take (see "Iteration 5"). No network calls are made anywhere
in this module (Requirement 5.5, verified by code review/lint rule
forbidding `fetch`/`XMLHttpRequest` in `src/lib/recorder.ts`).

### i18n (`src/lib/i18n.ts`)

```typescript
export type Locale = 'en' | 'lg';
export function t(dict: Record<Locale, Record<string, string>>, locale: Locale, key: string): string;
```

`t` falls back to `en` when a `lg` key is missing, and always returns a
non-empty string for any key present in the `en` dictionary (Requirement
7.1).

### Motion Mode (`src/lib/motion.ts`)

```typescript
export interface PresentationConfig {
  mode: 'animated' | 'static';
  animation: boolean;   // non-essential animation
  glowPulse: boolean;
  feedback: 'glow' | 'colour-change';
}

export function presentationFor(reducedMotion: boolean): PresentationConfig;
export function watchReducedMotion(
  onChange: (reduced: boolean) => void
): () => void; // returns unsubscribe
```

`presentationFor` is pure. `reducedMotion === true` yields the static
presentation: `{ mode: 'static', animation: false, glowPulse: false,
feedback: 'colour-change' }` (Requirement 7.4, 7.7). `watchReducedMotion`
reads `matchMedia('(prefers-reduced-motion: reduce)')` once at load,
calls `onChange` with the initial value, and subscribes to the query's
`change` event so a setting change applies without reload (Requirement
7.6). The app stores the value in a rune and derives the config via
`presentationFor`.

### Keymap (`src/lib/keymap.ts`) (amended for Requirements 7.3, 11, 12.4)

```typescript
export type Hand = 'left' | 'right';
export interface KeyAssignment { code: string; hand: Hand; }

/** instrumentTargets[i] = ordered Target ids of the i-th Active_Set instrument. */
export function assignHandKeys(
  instrumentTargets: readonly (readonly string[])[],
  activeSetSize: number,            // clamped to 1..3
): Map<string, KeyAssignment>;      // targetId -> key; surplus Targets are absent

export function applyKeys(targets: Target[], a: Map<string, KeyAssignment>): Target[]; // sets key/hand
export function keyLabel(code: string): string;  // 'KeyA' -> 'A', 'Digit1' -> '1', 'Semicolon' -> ';'
export function buildKeymap(targets: Target[]): Map<string, string>; // code -> targetId; skips keyless Targets
```

`assignHandKeys` is pure and uses fixed physical-key tables. Four rows, each
split into five left and five right keys (`KeyboardEvent.code`):

| Row | Left Hand_Zone | Right Hand_Zone |
|---|---|---|
| 0 | Digit1..Digit5 | Digit6..Digit0 |
| 1 | KeyQ KeyW KeyE KeyR KeyT | KeyY KeyU KeyI KeyO KeyP |
| 2 | KeyA KeyS KeyD KeyF KeyG | KeyH KeyJ KeyK KeyL Semicolon |
| 3 | KeyZ KeyX KeyC KeyV KeyB | KeyN KeyM Comma Period Slash |

Keyboard_Zones are disjoint row blocks chosen by `activeSetSize`:
`1 -> [0,1,2,3]`, `2 -> [[0,1],[2,3]]`, `3 -> [[0,1],[2],[3]]`. Within a
zone with `L` left and `R` right keys and `n` Targets, the left hand gets
`clamp(ceil(n/2), n - R, L)` Targets in order (low to high), the right hand
gets the next ones, and Targets beyond `L + R` get no entry (keyless, no
Key_Label, Req 11.7). Because zones are disjoint and each key is used at
most once, no key belongs to two Targets in the Active_Set (Req 11.2,
12.4). Only instruments at index `< 3` receive keys.

`App.svelte` computes `keyed = applyKeys(activeTargets, assignHandKeys(...))`
whenever the Active_Set changes and passes `keyed` to the Stage, the
Fallback_View and Learn. One window-level `keydown`/`keyup` listener in
`App.svelte` (replacing the per-view key handlers) uses `buildKeymap(keyed)`
keyed on `event.code`, ignores `e.repeat` and `ctrl`/`meta`, tracks
`heldKeys: code -> targetId` so a key-up releases the right Target even if
modifiers changed, and calls `onPlay`/`onRelease`. Sustained Targets (flute
hole, enkwanzi pipe) are released on key-up (Req 11.5); two keys down at once
call `onPlay` twice, so both Targets sound (Req 11.6). `buildKeymap` still
throws `KeymapCollisionError` on duplicate keys, now ignoring Targets whose
`key` is undefined.

### Drum modal synthesis (`data/drums.json`, `src/lib/audio/synth/drum.ts`, `src/lib/audio/drum-params.ts`) (Requirement 10)

```typescript
export const MAX_PARTIALS = 6;   // cap per hit: 6 oscillators per drum voice

export interface Partial { ratio: number; amp: number; decaySec: number; }
export interface DrumParams {
  drumId: string;                // 'drum-low' | 'drum-mid' | 'drum-high' | 'drum-engalabi'
  status: 'TBC' | 'confirmed';
  fundamentalHz: number;         // sound-design pitch, not a tuning claim
  partials: Partial[];           // ratio relative to fundamentalHz
  zoneSlope: { centre: number; edge: number }; // per-mode weight = exp(slope * modeIndex)
  rattle?: { enabled: boolean; grains: number; gain: number; bandHz: number; spreadSec: number };
}
export type DrumParamsResult =
  | { ok: true; params: DrumParams }
  | { ok: false; drumId: string; reason: string };

export function validateDrumParams(entry: unknown): DrumParamsResult;       // Req 10.9
export function loadDrumParams(json: unknown):
  { params: Map<string, DrumParams>; errors: { drumId: string; reason: string }[] };
export function modeGains(params: DrumParams, zone: 'centre' | 'edge'): number[]; // Req 10.2, 10.3
```

`data/drums.json` (all values TBC; the reader carries
`// TODO(cultural-review)`, Req 10.7):

```json
{
  "entries": [
    { "drumId": "drum-low", "status": "TBC", "fundamentalHz": 80,
      "partials": [
        { "ratio": 1.0,  "amp": 1.0,  "decaySec": 0.45 },
        { "ratio": 1.59, "amp": 0.6,  "decaySec": 0.30 },
        { "ratio": 2.14, "amp": 0.45, "decaySec": 0.22 },
        { "ratio": 2.30, "amp": 0.35, "decaySec": 0.18 },
        { "ratio": 2.65, "amp": 0.25, "decaySec": 0.14 },
        { "ratio": 2.92, "amp": 0.2,  "decaySec": 0.12 } ],
      "zoneSlope": { "centre": -0.45, "edge": 0.12 },
      "rattle": { "enabled": true, "grains": 6, "gain": 0.25, "bandHz": 3200, "spreadSec": 0.18 } },
    { "drumId": "drum-engalabi", "status": "TBC", "fundamentalHz": 240,
      "partials": [ "..." ],
      "zoneSlope": { "centre": -0.2, "edge": 0.25 } }
  ]
}
```

(`drum-mid` and `drum-high` follow the same shape with different
`fundamentalHz`; the three engoma entries use the Membrane_Ratios, Req 10.1.
The engalabi entry has a higher fundamental, slower-decaying partials and
flatter slopes, and no `rattle`, Req 10.5.)

Pure functions:

- `validateDrumParams` never throws. It returns `{ ok: false, drumId, reason }`
  (the id is `'unknown'` if absent) when `partials` is missing or empty, any
  `ratio` or `decaySec` is not a finite number greater than 0, any `amp` is not
  a finite number `>= 0`, `fundamentalHz` is not a finite number `> 0`, or
  `zoneSlope.centre >= zoneSlope.edge`. The last rule guarantees centre
  favours low modes and edge favours high modes (Req 10.2, 10.3).
- `modeGains(params, zone)` returns one gain per capped partial:
  `amp_i * exp(slope[zone] * i)` for `i < min(partials.length, MAX_PARTIALS)`.
  It is the only place that decides zone timbre.
- `loadDrumParams` validates each entry and returns the valid ones plus an
  error list. A rejected drum has no params, so `App.svelte` filters its
  Targets out of the catalog and shows `reason` in the drums picker note; the
  other drums stay playable. Requirement 10.9 is therefore met without
  substitute values.

`synth/drum.ts` replaces the oscillator + noise-burst voice. For one hit:

1. `gains = modeGains(params, zone)`; scale by `1 / sum(gains)` (clamped to a
   sensible maximum) for headroom, then by an accent from the optional hit
   velocity.
2. For each capped partial create a sine `OscillatorNode` at
   `fundamentalHz * ratio` with a `GainNode` whose gain falls exponentially to
   0.001 over `decaySec`. A short pitch drop (about 1.15x to 1x over 30 ms) is
   applied to the first partial only. All partial gains feed one output gain.
3. If `rattle?.enabled` (engoma only), schedule `grains` short (about 8 ms)
   noise bursts through a bandpass at `bandHz` at random offsets within
   `spreadSec`, each from the shared `noise.ts` buffer. Grain offsets use a
   seeded sequence per hit so tests can inspect them without Web Audio.
4. The returned `Voice` stops all oscillators after
   `max(decaySec) + 0.05` s. `stop(releaseMs)` ramps the output gain to 0, as
   before. A whole hit is one `Voice`, so one drum hit counts as one of the 16
   voices regardless of its partial count.

Engine wiring: `DRUM_SYNTH_HZ` is deleted; `makeVoice` looks up
`drumParams.get(t.instrumentId)` and returns `null` when absent. The
engalabi is a normal `drum-engalabi` Target pair (`-centre`, `-edge`) handled
by the same `case` (`t.instrumentId.startsWith('drum-')`). No audio file is
downloaded (Req 10.6). Docs list the sources and say the Membrane_Ratios
describe an ideal membrane, not a measured instrument (Req 10.8).

### Active_Set (`src/lib/picker.ts`) (Requirement 12)

```typescript
export const MAX_ACTIVE = 3;
export interface ToggleResult { set: PickerId[]; messageKey?: 'picker.limit'; }
export function toggleActive(set: readonly PickerId[], id: PickerId): ToggleResult;
```

`toggleActive` is pure. If `id` is in `set` it removes it, except that the
last remaining instrument is kept (the set never becomes empty, Req 12.1). If
`id` is absent and `set.length < MAX_ACTIVE` it appends `id`. If `id` is absent
and `set.length === MAX_ACTIVE` it returns the set unchanged with
`messageKey: 'picker.limit'`, which the picker renders through `i18n`
("You can play up to 3 instruments at once"; the Luganda string is TBC).
`App.svelte` replaces `selected: PickerId` with `active: PickerId[]`,
ignores disabled entries, and derives `activeTargets` per instrument for
`assignHandKeys`. Picker buttons keep `aria-pressed`. All Targets of all
active instruments stay touch-playable (Req 12.6). `Engine` keeps one
`VoicePool`, so the 16-voice limit is shared (Req 12.5). Ensemble mode is not
designed.

### Groove_Analyzer (`src/lib/groove.ts`) (Requirement 13.1, 13.3, 13.5)

```typescript
export const GROOVE_WINDOW_MS = 4000;
export const IDLE_MS = 3000;
export const MIN_DRUM_HITS = 4;
export const BPM_MIN = 40, BPM_MAX = 200;
export const FULL_ENERGY_HITS = 24;   // hits in the window that give energy 1
export const CHORD_MS = 30;           // gaps shorter than this are one gesture, not a beat

export interface Hit { t: number; instrumentId: string; }   // t in ms
export interface Groove { bpm: number; energy: number; isDrumGroove: boolean; idle: boolean; }
export function analyzeGroove(hits: readonly Hit[], now: number): Groove;
```

- `inWindow` = hits with `now - 4000 < t <= now` (future hits ignored).
- `idle` = no hit in the window within the last `IDLE_MS`, that is
  `now - latestT >= IDLE_MS` or no hits at all.
- `energy = min(1, inWindow.length / FULL_ENERGY_HITS)`, so it lies in `[0, 1]`.
- `bpm`: sort in-window times, take gaps `>= CHORD_MS`, take the median gap,
  `bpm = 60000 / median`, then fold by doubling or halving into
  `[BPM_MIN, BPM_MAX]`. With no usable gap, `bpm = 0`.
- `isDrumGroove = !idle && bpm > 0 && drumHits >= MIN_DRUM_HITS`, where
  `drumHits` counts in-window hits whose `instrumentId` starts with `drum-`.

The Engine keeps a hit log (array of `Hit`, pruned to the last 4 s on each
hit) and exposes `getGroove(nowMs)`. Hits come from `playTarget`, so
touch and keyboard hits feed it equally.

### Background_Singers (`src/lib/audio/synth/singers.ts`, `src/lib/groove.ts`) (Requirement 13.5 to 13.8, 13.10)

```typescript
export type Vowel = 'ooh' | 'aah';
export interface SingerPlan { startT: number; durMs: number; vowel: Vowel; pitchHz: number; }
export function scheduleResponse(groove: Groove, lastHitT: number): SingerPlan | null;

export const SINGER_BUDGET = 2;
export function createSingerVoice(ctx: AudioContext, dest: AudioNode, plan: SingerPlan, startAt: number): Voice;
```

`scheduleResponse` is pure and deterministic. It returns `null` unless
`groove.isDrumGroove` and `!groove.idle`. Otherwise with `beat = 60000 / bpm`:

- `startT = lastHitT + 0.5 * beat` (the off-beat gap after the phrase),
- `durMs = 0.4 * beat`, so the phrase ends at `lastHitT + 0.9 * beat`, before
  the predicted next beat at `lastHitT + beat`,
- `vowel = energy >= 0.5 ? 'aah' : 'ooh'`,
- `pitchHz` taken from the fixed list `[196, 220, 261.63, 293.66]` at index
  `round(bpm) % 4`. These are sound-design choices, not tuning claims.

Call-and-response timing: on every drum hit the Engine cancels any pending
response timer, then sets a new one for `scheduleResponse(getGroove(now),
now)`. The response only fires if no further drum hit arrives before
`startT`, so singers answer in gaps and never start on top of continued
playing. If the player stops, the last scheduled response sings once and then
`idle` ends the groove.

`createSingerVoice` is formant synthesis: one sawtooth `OscillatorNode` at
`pitchHz` into two parallel `BiquadFilterNode`s (`bandpass`, Q about 8) at the
vowel's formants (`ooh`: about 300 and 870 Hz; `aah`: about 730 and 1090 Hz,
approximate adult-voice values), summed into a gain with a 60 ms attack and
a 150 ms release. It is wordless, uses no audio file and is labelled
"synthesised" in docs and on the About screen (Req 13.6). Voices connect to
`masterGain`, so the Recorder captures them (Req 13.10).

The pool is `new VoicePool(SINGER_BUDGET)`. `VoicePool` gains an optional
constructor argument `max = MAX_VOICES` (the one change to `voice-pool.ts`,
default behaviour unchanged). Because it is a separate instance, singer
voices do not count against the 16-voice limit (Req 13.8). A toggle
`engine.setSingers(on)` (default `true`) gates scheduling; turning it off
cancels the pending timer. The UI toggle is a labelled button in the play
controls.

### Ghost_Dancer (`src/lib/dancer.ts`, `src/lib/views/GhostDancer.svelte`) (Requirement 13.2 to 13.4, 13.9, 7.7)

*Amended in the Requirements 15 to 18 iteration:* in the 3D Stage the
Ghost_Dancer is realised by the Dancer_Characters (see "Realistic dancers").
`dancer.ts` keeps `dancerAlpha` and `dancerFrame` (alpha and brightness for
both renderers) and keeps `dancerPose`/`advancePhase` for the Silhouette_Dancer
only. `GhostDancer.svelte` becomes the Silhouette_Dancer: it is mounted only
while `viewMode === 'fallback'` or after a dancer asset failure, and only when
`dancers.mode !== 'off'`. The paragraph below describes the old stick figure;
its drawing is replaced as described under "Silhouette_Dancer".

```typescript
export interface Pose {            // radians, 0 = rest
  torsoLean: number; headTilt: number;
  lShoulder: number; lElbow: number; rShoulder: number; rElbow: number;
  lHip: number; lKnee: number; rHip: number; rKnee: number;
  bounce: number;                  // vertical offset, fraction of figure height
}
export const REST_POSE: Pose;
export const MAX_ANGLE = Math.PI;  // hard bound on every angle
export function dancerPose(phase: number, energy: number): Pose;
export function advancePhase(phase: number, bpm: number, dtMs: number): number; // in [0, 1)
export const FADE_START_MS = 3000, FADE_MS = 2000;
export function dancerAlpha(msSinceHit: number): number;     // 1 until 3 s, linear to 0 at 5 s
export interface DancerFrame { pose: Pose; alpha: number; brightness: number; }
export function dancerFrame(a: {
  phase: number; energy: number; msSinceHit: number; reducedMotion: boolean;
}): DancerFrame;
```

- `dancerPose`: each joint is `A_j * e * sin(2π (phase + o_j))` with fixed
  per-joint maximum `A_j <= 1.2` rad and phase offset `o_j`, and `e` is
  `energy` clamped to `[0, 1]`. Non-finite inputs are treated as 0. Movement
  speed comes from `advancePhase` (one cycle per two beats at the analyzer
  `bpm`; the phase holds when `bpm` is 0); movement amplitude comes from
  `energy`.
- `dancerAlpha` keeps full alpha for 3 s after the last hit, then falls
  linearly to 0 over 2 s (Req 13.3).
- `dancerFrame` with `reducedMotion: true` returns `REST_POSE` for every
  input and `brightness = energy * alpha` (a still glow following energy,
  Req 13.9, 7.7). With `reducedMotion: false`, `brightness = (0.4 + 0.6 *
  energy) * alpha`.

`GhostDancer.svelte` is a `<canvas>` absolutely positioned behind the
Stage and Fallback_View (`z-index` below, `pointer-events: none`,
`aria-hidden="true"`). It draws a generic figure from circles and thick
rounded line segments: a head circle, torso, two-segment arms and legs. It
has no costume, mask, face or symbols, a translucent violet-white fill and a
canvas `shadowBlur` glow (Req 13.4, 13.11). It sits at the centre-rear of the
available area and is drawn at about 60% of the area's height, so it never
covers Targets, which are drawn above it (Req 14.9). A `requestAnimationFrame`
loop runs only while `alpha > 0`; when `alpha` reaches 0 it clears the canvas
and stops. In reduced-motion mode no loop is needed: it redraws the still
figure only when `brightness` changes (at most a few times per second from the
groove poll). In that mode the figure is a still glow, not a pose.

### three.js Stage (`src/lib/stage/`, `src/lib/views/Stage3D.svelte`) (Requirement 14)

New modules (instruments are procedural with no asset files; the Dancer_Assets of the next section are the only loaded files):

```
src/lib/stage/
  scene.ts        createStage(canvas, opts): StageHandle   (renderer, camera, lights, picking, render-on-demand)
  layout.ts       layoutSlots(count): Slot[]               (pure)
  textures.ts     woodTexture(), hideTexture()             (canvas -> CanvasTexture, cached)
  builders/
    drum.ts       buildDrum(def): Group      (LatheGeometry shell, CylinderGeometry head, TorusGeometry rim)
    xylophone.ts  buildXylophone(keys): Group (BoxGeometry bars on a frame)
    flute.ts      buildFlute(holes): Group    (CylinderGeometry tube, TorusGeometry hole rings)
    adungu.ts     buildAdungu(strings): Group (LatheGeometry bowl, BoxGeometry arch segments, thin boxes as strings)
    akogo.ts      buildAkogo(tines): Group    (BoxGeometry body, thin BoxGeometry tines)
    enkwanzi.ts   buildEnkwanzi(pipes): Group (CylinderGeometry pipes of graded length)
```

```typescript
export interface StageHandle {
  setInstruments(groups: { instrumentId: string; targets: Target[] }[]): void; // rebuild + layout
  flash(targetId: string, on: boolean): void;       // hit feedback, requests a render
  setPresentation(p: PresentationConfig): void;
  resize(w: number, h: number): void;
  labelPositions(): { targetId: string; x: number; y: number }[]; // screen px for Key_Label overlay
  dispose(): void;                                  // dispose geometries, materials, textures, renderer
}
export function createStage(canvas: HTMLCanvasElement, opts: {
  onPlay(id: string): void; onRelease(id: string): void;
}): StageHandle;

export interface Slot { x: number; z: number; scale: number; }
export function layoutSlots(count: number): Slot[];
```

Imports are named and per-module from `three` only:
`WebGLRenderer, Scene, PerspectiveCamera, LatheGeometry, CylinderGeometry,
BoxGeometry, TorusGeometry, MeshStandardMaterial, Mesh, Group,
DirectionalLight, HemisphereLight, Raycaster, Vector2, CanvasTexture,
PCFSoftShadowMap, SRGBColorSpace`. No `import * as THREE`, no
post-processing. *Amended:* the only addon imports allowed are `GLTFLoader`,
`MeshoptDecoder` and `SkeletonUtils`, and only from `dancers.ts`, through
dynamic `import()` (Requirement 16.11). The Svelte file `Stage3D.svelte` stays
lazy (`import('./lib/views/Stage3D.svelte')` in `App.svelte`), so all three.js
code lands in the one 3D lazy chunk (Req 14.6).

Behaviour:

- **Builders**: each returns a `Group` of meshes. Every playable mesh sets
  `mesh.userData.targetId = target.id`; decorative meshes have none. A drum
  builder produces the shell via `LatheGeometry` (a profile curve of points),
  a hide head via a short `CylinderGeometry` with `hideTexture`, and a rim
  `TorusGeometry`; the centre and edge Targets are two concentric disc meshes
  on the head (`drum-*-centre` inner disc, `drum-*-edge` outer ring built with
  `RingGeometry`-like `CylinderGeometry` plus a `TorusGeometry`, or two
  cylinders where the outer is lower than the inner). The engalabi builder uses
  a long cylindrical shell. All proportions are TBC (Req 14.8; docs say so).
- **Textures**: `textures.ts` draws wood grain (random vertical sine-warped
  stripes in brown tones) and hide (mottled warm grey/tan with a few speckles)
  into a 128 x 128 `canvas`, wrapped in `CanvasTexture`, cached, so no image
  file is loaded (Req 14.2). Size stays small for memory and for the budget.
- **Lighting and shadows**: one `DirectionalLight` (castShadow, shadow map 512
  x 512, `PCFSoftShadowMap`), one `HemisphereLight` as the ambient term, dark
  background so glowing emissive Targets stand out (Req 14.3, 7.5). Only
  instrument groups cast, and a ground plane receives, shadows.
- **Pixel ratio**: `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`.
  `antialias: false`.
- **Render on demand** (*amended: a continuous loop runs only while dancers are
  visible, see "Render loop and cost"*): no continuous loop otherwise. `requestRender()` schedules one
  `requestAnimationFrame` if none is pending. It is called on `setInstruments`,
  `resize`, `flash`, and from the short animation loop below. A press animation
  (the Target mesh moves down a few units and its emissive intensity rises)
  runs a rAF loop only while any mesh is mid-transition (about 120 ms), then
  stops. In `reducedMotion` (`presentation.animation === false`) there is no
  position change and no transition, only an emissive colour change, which is
  a single render (Req 7.7).
- **Picking**: one `pointerdown`/`pointerup`/`pointercancel` listener set on
  the canvas, `touch-action: none`. On `pointerdown`, map the position to NDC,
  `raycaster.setFromCamera`, `intersectObjects(playableMeshes)`, walk to the
  first hit with `userData.targetId`, record `pointerId -> targetId` in a
  `Map`, call `onPlay`, `flash(on)`. Each pointer is handled independently, so
  several fingers play several Targets (Req 14.5, 1.3). On
  `pointerup`/`cancel`, look up the id and call `onRelease` (a no-op for
  non-held Targets in the engine). If the ray hits nothing, nothing plays.
  Pointers moving onto another mesh do not retrigger (same as the CSS
  Stage today).
- **Layout** (*amended: the numbers below are superseded by "Instrument size and framing"; the camera field-of-view rule in this bullet is replaced by `fitCameraToBox`*): `layoutSlots(count)` for `count` in 1..3 returns that many
  non-overlapping `{x, z, scale}` slots along a shallow arc, e.g. 1 -> centre
  at scale 1; 2 -> `x = -1.1, +1.1` at scale 0.9; 3 -> `x = -2.2, 0, 2.2` at scale
  0.75. A slot's footprint width is fixed per slot and smaller than the spacing
  to the next slot, so slots do not overlap (Req 12.3, 12.6). Out-of-range
  `count` is clamped to 1..3. Each instrument group is scaled to fit its slot.
  The camera sits above and in front, looking at the origin, with the
  `PerspectiveCamera` field of view adjusted by `resize` so all three slots fit
  in portrait phone widths.
- **Key_Label**: an HTML overlay `<div>` of small `<span>` badges (only for
  Targets with a `key`), positioned by `labelPositions()` after each
  `setInstruments`, `resize` and orientation change (positions only change
  then). `pointer-events: none`, `aria-hidden`. Surplus keyless Targets get no
  badge (Req 11.7, 11.3). Labels are anchored to the top-centre of each Target
  mesh and offset above so they sit on the Targets without covering the Ghost
  dancer behind (Req 14.9).
- **Accessibility**: a visually hidden `<ul>` of `<button>` elements (one per
  Target, `aria-label = target.label`, `aria-keyshortcuts = keyLabel(key)`)
  stays in the DOM for screen readers and for Enter/Space activation.
  The canvas itself is `aria-hidden`.
- **Context loss**: a `webglcontextlost` listener calls `preventDefault`, and
  `webglcontextrestored` rebuilds the scene. If `createStage` throws (WebGL
  creation failure), `Stage3D.svelte` reports it to `App.svelte`, which falls
  back to the Fallback_View for the session (Req 14.7).
- **Cleanup**: `dispose()` runs on unmount and when the Active_Set changes
  (old groups are removed and their geometries, materials and textures
  disposed; shared textures are cached and disposed only on stage dispose).

`Stage3D.svelte` shrinks to a thin component: it owns the `<canvas>`,
overlay and hidden buttons, creates the stage in `onMount`, calls
`setInstruments` and `setPresentation` from `$effect`s, and forwards
`onPlay`/`onRelease`. It no longer contains the CSS 3D markup.

## Iteration 3: realistic dancers, bigger instruments, playful UI (Requirements 15 to 18)

### Asset pipeline (`scripts/build-dancers.ts`, `data/dancers.json`) (Requirement 16)

Run by hand with `npm run build:dancers`; it is not part of `vite build`, so a
normal build needs no source packs. The outputs in `public/models/` are
committed. The source packs (Quaternius "Universal Base Characters" Standard,
glTF, Godot/UE variant, and "Universal Animation Library" `UAL1.glb`, both
from the mirrors the project owner named) are downloaded by hand into
`assets-src/dancers/`, which `.gitignore` excludes (Req 16.12).

New dev dependencies: `@gltf-transform/core`, `@gltf-transform/functions` (named
in the requirement), plus the packages those functions need at run time:
`@gltf-transform/extensions` (meshopt and webp extensions), `meshoptimizer`
(encoder), and `sharp` (texture resize and webp encode). Versions are pinned
when installed. They are dev-only, so they add nothing to the shipped bundle.

`data/dancers.json` (read by the script and by the runtime):

```json
{
  "status": "TBC",
  "characters": {
    "male":   { "source": "assets-src/dancers/<Superhero_Male_FullBody file>",   "baseColor": "<dark-skin base colour file>" },
    "female": { "source": "assets-src/dancers/<Superhero_Female_FullBody file>", "baseColor": "<dark-skin base colour file>" }
  },
  "animations": "assets-src/dancers/UAL1.glb",
  "clips": [
    { "out": "idle",   "source": "<UAL1 clip name>", "role": "idle",  "intensity": 0.0 },
    { "out": "sway",   "source": "<UAL1 clip name>", "role": "step",  "intensity": 0.3 },
    { "out": "dance1", "source": "<UAL1 clip name>", "role": "dance", "intensity": 0.55 },
    { "out": "dance2", "source": "<UAL1 clip name>", "role": "dance", "intensity": 0.8 }
  ],
  "accessories": { "male": [], "female": [] },
  "characterHeight": 1.5
}
```

The `<...>` values are placeholders: the exact clip and file names are not
known from the requirement. `npm run build:dancers -- --list` prints every clip
name, every node and mesh name, and the texture file names of the sources, and
the implementer fills the table from that listing. Clips are generic dance
emotes. They are not claimed to be traditional dances, so the file carries no
cultural claim; `status: "TBC"` marks the intensity values as tunable
sound-design-style choices.

`validateDancerData(json)` (pure, in `src/lib/stage/dancers.ts`) returns
`{ ok: true }` or `{ ok: false, reason }`. It accepts a table with 4 to 6
clips, at least one `idle`, at least one `step`, 2 to 3 `dance`, unique `out`
names, and every `intensity` in `[0, 1]` (Req 16.2). The script and a unit
test both call it.

Script steps:

1. `NodeIO` with `ALL_EXTENSIONS` and the meshopt decoder and encoder registered.
2. **Characters** (one document each): `document.getRoot().listAnimations()`
   disposed (clips come from the animation file); every node listed in
   `accessories[sex]` removed with its mesh (Req 16.7); every material gets
   `setNormalTexture(null)`, `setMetallicRoughnessTexture(null)`,
   `setOcclusionTexture(null)`, `setEmissiveTexture(null)`, then
   `metallicFactor = 0`, `roughnessFactor = 0.9`; the base colour texture is
   replaced by the configured dark-skin file; `prune()` removes the orphaned
   textures; `textureCompress({ encoder: sharp, targetFormat: 'webp', resize:
   [512, 512] })` limits the longer side to 512 px (Req 16.3);
   `dedup()`, then `meshopt({ encoder: MeshoptEncoder, level: 'medium' })`
   (Req 16.4). If webp support in a target browser is in doubt, `--jpeg`
   switches `targetFormat` to `'jpeg'`.
3. **Animations**: load `UAL1.glb`; for each plan entry find the source clip by
   exact name (or the entry's regular expression), rename it to `out`, dispose
   every other animation (Req 16.2). Dispose meshes, skins, materials, and
   textures, keep the skeleton node hierarchy (animation channels target nodes
   by name), then `prune({ keepLeaves: true })`, `resample()`, and `meshopt()`.
   A plan entry with no match makes the script exit non-zero naming the role
   (Req 16.13).
4. **Rig check**: collect the node names targeted by the kept channels and the
   joint names of each character's skin; if one is missing from a character,
   exit non-zero naming the first missing joint (Req 16.6). The check is what
   makes "same universal rig" a verified claim and not an assumption.
5. **Size check**: sum the three output sizes; above `3 * 1024 * 1024` bytes the
   script exits non-zero naming the largest file and the total (Req 16.5).
6. Print triangle count per character, clip names with durations, and sizes, so
   the numbers go into `docs/performance.md`.
7. `public/models/LICENSE-quaternius.txt` is copied from the source licence
   files plus an attribution header (Req 16.8). It is a manual step done once
   and committed; the script fails if the file is missing so the licence trail
   cannot be skipped.

Build integration (`vite.config.ts`, `scripts/check-budget.ts`, Req 16.10, 17.12):

- `workbox.globPatterns` gains `glb` and `txt`, so the models and the licence
  file are precached and the About link works offline.
- `workbox.maximumFileSizeToCacheInBytes` is set to `3 * 1024 * 1024`. The
  Workbox default is 2 MiB per file, and a larger file would be skipped without
  failing the build, which would silently break offline dancers.
- `check-budget.ts` gains `DANCER_ASSETS = 'dancer-assets'`: `measureDist` sums
  the raw bytes of `dist/models/*.glb` (they are already compressed) and
  `readLimits` reads the new tech.md row. `checkBudget` is unchanged, so
  Property 16 still covers it. Precache total stays 5 MB; with 3 MB of models
  the application files must stay under about 2 MB raw, and the measured values
  go to `docs/performance.md`.
- The asset audit in `stage.test.ts` is rewritten: model references are allowed
  only for `dancer-male.glb`, `dancer-female.glb`, `dancers-anims.glb` (as URL
  strings in `dancers.ts`); the only allowed `three/addons` specifiers are
  `loaders/GLTFLoader.js`, `libs/meshopt_decoder.module.js`, and
  `utils/SkeletonUtils.js`, and only in `dancers.ts`; `public/models` must hold
  exactly the three `.glb` files and `LICENSE-quaternius.txt` (Req 16.11).
  `no-network.test.ts` forbids `fetch(` in `src/lib`, so loading goes through
  `GLTFLoader.loadAsync`, which keeps that audit unchanged.

### Settings model (`src/lib/settings.ts`) (Requirements 15.2 to 15.5, 17.7)

```typescript
export type DancerMode = 'off' | 'lead' | 'group';
export type DancerWho = 'both' | 'male' | 'female';
export type MotionPref = 'system' | 'reduce';
export interface Settings {
  dancers: { mode: DancerMode; who: DancerWho };
  singers: boolean;          // Req 13.7, default true
  motion: MotionPref;
  locale: Locale;            // 'en' | 'lg'
  batterySaver: boolean;
}
export const SETTINGS_KEY = 'omuziki.settings.v1';
export const DEFAULT_SETTINGS: Readonly<Settings>; // lead, both, singers true, system, en, saver false
export function parseSettings(raw: string | null | undefined): Settings;  // never throws
export function serialiseSettings(s: Settings): string;                    // JSON
export function loadSettings(storage?: Pick<Storage, 'getItem'>): Settings;
export function saveSettings(s: Settings, storage?: Pick<Storage, 'setItem'>): void; // swallows storage errors
export function effectiveReducedMotion(s: Settings, systemReduced: boolean): boolean; // systemReduced || motion === 'reduce'
```

`parseSettings` parses JSON inside a try/catch and validates field by field
against the allowed values. A field that is missing or invalid takes its
default and every valid field is kept (Req 15.5). Unknown fields are dropped.
`loadSettings` and `saveSettings` wrap `localStorage` in try/catch, because
storage access can throw in private browsing; on failure the Studio runs with
defaults and nothing is persisted. The record holds no personal data (Req 8.3).

`App.svelte` holds one `settings` rune: it replaces the loose `locale` and
`singers` state, saves on every change through an `$effect`, passes
`dancers`, `batterySaver`, and `effectiveReducedMotion(settings, systemReduced)`
to the views, and applies `singers` to the engine. The motion setting can only
add reduction; it cannot switch off the operating-system preference.

### Realistic dancers (`src/lib/stage/dancers.ts`) (Requirement 15)

```typescript
export type ClipRole = 'idle' | 'step' | 'dance';
export interface ClipInfo { name: string; role: ClipRole; intensity: number } // from data/dancers.json

export const SWAY_ENERGY = 0.08;      // below this, or idle: sway
export const HYSTERESIS = 0.12;       // keep the current clip if it is nearly as good
export const CROSSFADE_S = 0.6;       // Req 15.8
export const MIN_DWELL_MS = 2500;     // controller: minimum time on a clip, except to or from idle
export const CLIP_BPM = 110;          // tempo at which a clip plays at speed 1; TBC, tuned by eye
export const RATE_MIN = 0.75, RATE_MAX = 1.5; // Req 15.9

export function pickClip(
  groove: Pick<Groove, 'energy' | 'idle'>,
  clips: readonly ClipInfo[],
  current?: string,
  rank?: number,                      // 0 = lead; 1, 2 = extra dancers
): string | null;
export function playbackRate(bpm: number): number;

export interface DancerSlot { sex: 'male' | 'female'; x: number; z: number; phase: number; rank: number }
export const DANCER_SEPARATION = 0.7;  // minimum distance between two dancers, scene units
export const DANCER_RADIUS = 0.35;     // half of the separation
export const BACK_GAP = 0.9;           // first row distance behind the instruments
export const ROW_GAP = 0.8;
export const PREFERRED_SPACING = 1.1;
export function dancerCount(mode: DancerMode, who: DancerWho): number;
export function placeDancers(
  s: { mode: DancerMode; who: DancerWho },
  area: { halfWidth: number; frontZ: number },
): DancerSlot[];

export function validateDancerData(json: unknown): { ok: true } | { ok: false; reason: string };

export interface DancerAssets { male: GLTF; female: GLTF; clips: AnimationClip[] }
export function loadDancerAssets(baseUrl: string): Promise<DancerAssets>;
export interface DancersHandle {
  group: Group;
  setSettings(s: { mode: DancerMode; who: DancerWho }, area: { halfWidth: number; frontZ: number }): void;
  update(dtMs: number, g: Groove, msSinceHit: number, reducedMotion: boolean): void;
  isVisible(): boolean;             // alpha > 0 and at least one rig
  dispose(): void;
}
export function createDancers(assets: DancerAssets, clipTable: ClipInfo[]): DancersHandle;
```

**`pickClip`** (pure, deterministic, never throws):

1. No clips: return `null`.
2. `quiet = groove.idle || groove.energy < SWAY_ENERGY`. If `quiet`, candidates
   are the `idle` clips; with no idle clip, the single lowest-intensity clip.
   Otherwise candidates are the `step` and `dance` clips; with none, all clips.
3. Sort candidates by `|intensity - energy|`, ties to the lower intensity, then
   by name. The target is the `rank`-th entry (wrapping when `rank` exceeds
   the candidate count). The lead (`rank 0`) gets the nearest clip and extras
   get the next nearest, so extras dance a different clip whenever two or more
   candidates exist (Req 15.7).
4. If `current` is among the candidates and its distance is at most the
   target's distance plus `HYSTERESIS`, return `current`. This stops the clip
   flickering when the energy hovers between two clips.

**`playbackRate(bpm)`**: for finite `bpm > 0` it returns
`clamp(bpm / CLIP_BPM, RATE_MIN, RATE_MAX)`; for `0`, negative, or non-finite
`bpm` it returns `1` (Req 15.9). The analyzer already folds `bpm` into
`[40, 200]`.

**`placeDancers`** (pure): `dancerCount` is `0` for `off`; `lead`: `1` for a
single sex and `2` for both; `group`: `3` for a single sex and `4` for both
(Req 15.6). Order: leads first (male, then female), then extras alternating the
sexes. Slots go in rows behind the instruments: row `r` has
`z = frontZ - BACK_GAP - r * ROW_GAP`. With usable width
`U = 2 * max(0, halfWidth - DANCER_RADIUS)`, a row holds
`cols = floor(U / DANCER_SEPARATION) + 1` dancers, and `m` dancers in a row are
spaced `min(PREFERRED_SPACING, U / (m - 1))` apart (one dancer sits at `x = 0`)
and centred on `x = 0`. Because `cols - 1 <= U / DANCER_SEPARATION`, spacing
within a row is at least `DANCER_SEPARATION`, and `ROW_GAP >= DANCER_SEPARATION`
keeps rows apart, so no two dancers overlap. Every slot's `z` is below
`frontZ - BACK_GAP`, so every dancer stands behind the instruments (Req 14.9).
`phase = index / count` gives each dancer its own phase offset (Req 15.7).
`halfWidth` is the half-width of the camera frustum at the first dancer row,
read from the Camera_Frame, so dancers stay inside the visible width even when
one narrow instrument fills the screen.

**Loading** (`loadDancerAssets`): `import('three/addons/loaders/GLTFLoader.js')`,
`import('three/addons/libs/meshopt_decoder.module.js')` and
`import('three/addons/utils/SkeletonUtils.js')` run inside the function, so
nothing loads unless dancers are on. `GLTFLoader.setMeshoptDecoder` is set, and
three `loadAsync` calls fetch `${import.meta.env.BASE_URL}models/…glb` in
parallel. No `fetch` appears in our code. A rejected promise, a decode error, or
a missing clip name makes `Stage3D.svelte` report `onDancerFail`, and `App`
switches to the Silhouette_Dancer for the session (Req 15.16).

**Rigs** (`createDancers`): for each slot, `SkeletonUtils.clone(gltf.scene)`
of the chosen sex, scaled so its bounding-box height equals `characterHeight`,
placed at the slot, `castShadow = receiveShadow = false`, `frustumCulled`
left true. One `AnimationMixer` per rig, one `AnimationAction` per clip (created
on first use). Clip tracks bind by node name, which the rig check in the asset
script guarantees. The mixer for a new action starts at
`time = phase * clip.duration`, so every dancer is at a different point in the
cycle (Req 15.7).

**`update(dtMs, groove, msSinceHit, reducedMotion)`**, called once per rendered frame:

- `frame = dancerFrame({ phase: 0, energy: groove.energy, msSinceHit, reducedMotion })`.
  `alpha` (3 s hold, 2 s fade, the existing timing) sets each Spirit_Material's
  `opacity`, and `brightness` sets the shared `uGlow` uniform (Req 15.11, 15.14).
- When `alpha === 0` the group is hidden (`visible = false`) and `isVisible()`
  returns false, so the loop can stop.
- Animated: every 250 ms and after `MIN_DWELL_MS` on the current clip (not
  applied when the target or the current clip has role `idle`), each rig calls
  `pickClip(groove, clips, current, rank)`. If the result differs, the new
  action is reset, started at its phase offset, and the old action calls
  `crossFadeTo(next, CROSSFADE_S, false)` (Req 15.8). `mixer.timeScale =
  playbackRate(groove.bpm)` (Req 15.9). `mixer.update(dtMs / 1000)`.
- Reduced motion: each rig plays the `idle` clip at `time = 0` with
  `paused = true`, one `mixer.update(0)` so the pose is applied, and no further
  mixer updates (Req 15.14). The brightness follows `groove.energy` through
  `dancerFrame`, whose reduced-motion branch is `energy * alpha`.

**Spirit_Material** (`makeSpiritMaterial`): a `MeshStandardMaterial` per mesh with
the source `map` kept (so the skin tone comes from the texture), `color =
0x8a7cc8` (a darkening violet multiplier), `roughness 0.9`, `metalness 0`,
`transparent true`, `depthWrite true` (so overlapping limbs do not show through
each other and no per-frame sorting is needed), and a small emissive term.
`onBeforeCompile` adds three uniforms shared by all rigs (`uRimColor`,
`uRimPower = 2.5`, `uGlow`) and, after `#include <emissivemap_fragment>`,
inserts `float fres = pow(1.0 - saturate(dot(normalize(normal),
normalize(vViewPosition))), uRimPower); totalEmissiveRadiance += uRimColor *
fres * uGlow;`. `normal` and `vViewPosition` exist at that point in the
standard fragment shader. If the include token is not found in the shader
string, the patch is skipped and the material still renders as a dark
translucent emissive body. This is the only custom GLSL (Req 15.12). The
instruments' emissive glow colour (`0x7c5cff`) is reused for the rim.

**Respectful look** (Req 15.13): the asset script removes accessory meshes
named in `data/dancers.json` (cape, mask, emblem, or similar, found with
`--list`); the Spirit_Material darkens and tints the body so the characters
read as glowing figures; the implementer reviews the rendered characters once
and records the review in `docs/instrument-notes.md`. The check cannot be
automated because it is a visual judgement about clothing, so it is a manual
review item and not a property. The docs describe the dancers as generic
animated figures that follow the player's rhythm, not as a traditional dance.

#### Dancer garments (`src/lib/stage/garments.ts`) (Req 15.13)

The shipped Quaternius bodies carry only underwear painted into the skin
texture, so the clothing is built in code and drawn over them. No garment model
or texture file is downloaded. This subsection supersedes the "removes accessory
meshes" approach of **Respectful look** for the clothing requirement; the
accessory removal stays.

```ts
export type Sex = 'male' | 'female';
export interface GarmentPart {
  kind: 'body' | 'skirt' | 'sleeve' | 'shoulderPuff' | 'sash';
  bone: RegExp;                          // name pattern, e.g. /hips|pelvis/i
  profile?: { r: number; y: number }[];  // LatheGeometry profile, y as a fraction of character height
  radius?: number;                       // sleeve / puff radius, fraction of character height
  length?: number;                       // sleeve length, fraction of character height
  color: number;                         // single plain colour, no map fields
}
export interface GarmentSpec {
  sex: Sex;
  top: number;       // highest covered point, fraction of height (shoulder height)
  bottom: number;    // lowest covered point, fraction of height (ankle height)
  parts: GarmentPart[];
  status: 'TBC';
}
export function garmentSpec(sex: Sex): GarmentSpec;                 // pure, no three import
export function buildGarment(sex: Sex, skeleton: THREE.Skeleton,
  material: THREE.Material): THREE.Mesh[];                           // three side; throws on a missing bone
```

- `garmentSpec` is pure and has no `three` import. Male (kanzu shape): one
  `body` part, a lathe profile from the shoulders to the ankles with a straight
  hang, plus long `sleeve` parts on the upper-arm bones. Female (gomesi shape):
  a `body` bodice from shoulders to waist, a `skirt` lathe profile flaring from
  the waist to the floor-length hem, two `shoulderPuff` parts raised above the
  upper-arm bones, and a `sash` band at the waist. Every `color` is one plain
  number, with no `map`, pattern, emblem, or text fields. The whole spec
  carries `status: 'TBC'` and a `// TODO(cultural-review)` comment: shapes,
  colours, and the garment names are not validated.
- `buildGarment` creates one `Mesh` per part (`LatheGeometry` for body, skirt
  and sash; `CylinderGeometry` or `SphereGeometry` scaled for sleeves and puffs)
  and parents each to a named bone found by the part's name pattern: hips,
  spine, or chest for the robe body and skirt; upper-arm bones for sleeves and
  puffs. Because the meshes are children of bones, the garment moves with the
  animation. Dimensions come from the character height, so the garment scales
  with each dancer.
- Coverage of the painted underwear: the source body meshes stay in the
  `SkeletonUtils.clone`, and the garment is sized slightly larger than the body's
  bounding cylinder per bone (radius times about 1.08), so the body does not
  show through. Where a body mesh is wholly covered it may also be hidden
  (`visible = false`).
- The `Spirit_Material` is applied to every garment mesh: `makeSpiritMaterial`
  is called with the part colour and no `map`, so the rim glow and fade `alpha`
  from `dancerFrame` apply to garments through the same shared uniforms.
- Budget: about 2000 triangles per garment (lathe segments 16 to 24, a few
  rings), well below the frame-time budget in `steering/tech.md`.
- `createDancers` calls `buildGarment(sex, skeleton, material)` once per cloned
  rig, after the clone and before the first frame.
- Respectful look: a plain single colour, no emblem, no text, and no claim that
  the dance or the dancers represent a tradition. The About screen lists the
  garment shapes as TBC (Req 15.13, 15.17).

**About** (Req 15.17): `data/about.json` gains a `credits` entry
(`name: "Quaternius"`, the two pack names, links, and a `licence` string copied
from the licence file). A unit test reads `public/models/LICENSE-quaternius.txt`
and asserts it contains the `licence` string, so the About text cannot drift
from the file. The About view also links to `models/LICENSE-quaternius.txt`.

### Render loop and cost (Requirements 15.18, 17.11)

Dancers need a continuous loop because skinned animation changes every frame.
The previous Stage rendered on demand. The loop is the main battery and CPU
cost of this iteration, so it is bounded:

- It runs only while `dancers.isVisible()`, an effect (sparks, ripples, press
  animation) is active, or a Beat_Light pulse is running. Within 5 s after the
  last hit (3 s hold plus 2 s fade) dancers are hidden and the loop stops, back
  to render on demand. Before the first hit `msSinceHit` is `Infinity` and
  `dancerAlpha` treats a non-finite value as 0 ms, so dancers are visible and
  swaying on load; that existing behaviour is kept, and it means the loop runs
  from load until the first hit has faded. A quiet idle sway is capped at 30 fps
  because slow motion does not need 60.
- Frame rate cap: `frameCapFor(saver, slow, quiet)` returns `30` when battery
  saver is on, when the device was measured slow, or when the groove is quiet;
  otherwise `60`. `isSlow(avgFrameMs)` is `avgFrameMs > 24` over the last 60
  frames, measured while the cap is 60; once slow, the session stays at 30
  (no flip-flopping). `shouldRenderFrame(nowMs, lastMs, capFps)` returns true
  when `lastMs` is `null` or `nowMs - lastMs >= 1000 / capFps - JITTER_MS`
  with `JITTER_MS = 2`, which lets a 60 Hz display reach 60 fps despite `rAF`
  jitter.
- Dancers cast and receive no shadows, and `renderer.shadowMap.autoUpdate` is
  false; `renderer.shadowMap.needsUpdate = true` is set only when instruments
  are rebuilt or a Target animation runs. This removes the shadow pass from
  most frames.
- Pixel ratio stays capped at 1.5.
- In reduced motion there is no loop: a hit renders one frame, and a single
  `setTimeout` at `FADE_START_MS + FADE_MS` after the hit renders the hidden
  state. The pose is frozen, so no animation is needed.
- If the measured frame time on the Reference_Device misses the budget, the
  fallbacks in order are: limit Full group to 3 characters, set the pixel ratio
  to 1.0 while dancers are visible, and drop the rim shader patch. The measured
  numbers go to `docs/performance.md`.

### Instrument size and framing (Requirement 17.1 to 17.5)

`src/lib/stage/layout.ts` is amended. `BASE_FOOTPRINT` stays 1.2, every slot
has `scale = 1`, and slots are packed by pitch:

```typescript
export const SLOT_GAP = 0.15;
// pitch = BASE_FOOTPRINT + SLOT_GAP; x_i = (i - (n - 1) / 2) * pitch
// z: 0 for 1 and 2 instruments; [0.25, 0, 0.25] for 3
```

The old rule (distance greater than the sum of both widths) forced a gap about
as wide as an instrument and, together with scale 0.9 and 0.75, made the
instruments small. Property 35 is amended to the new rule (centre distance at
least half the sum of the widths plus `SLOT_GAP`).

`src/lib/stage/frame.ts` (pure, no three.js):

```typescript
export type V3 = readonly [number, number, number];
export interface Box { min: V3; max: V3 }
export const CAMERA_FOV_DEG = 40;
export const CAMERA_PITCH_DEG = 28;
export const FRAME_FILL = 0.92;        // outermost point reaches 92% of the half-extent (Req 17.1 asks for 80%)
export const NEAR_CLEARANCE = 0.1;
export interface CameraFrame {
  position: V3; target: V3; distance: number;
  limitedBy: 'width' | 'height' | 'near';
}
export function fitCameraToBox(
  box: Box, aspect: number,
  vFovDeg = CAMERA_FOV_DEG, pitchDeg = CAMERA_PITCH_DEG, fill = FRAME_FILL,
): CameraFrame;
export function projectToNdc(frame: CameraFrame, aspect: number, vFovDeg: number, p: V3): [number, number, number]; // x, y, depth
export function platformFor(box: Box, margin?: number, backExtent?: number): Box;
export function frustumHalfWidthAt(frame: CameraFrame, aspect: number, vFovDeg: number, z: number): number;
```

`fitCameraToBox` looks at the box centre from above and in front. With
`p = pitchDeg`, the camera offset direction is `(0, sin p, cos p)`, the camera
right axis is `(1, 0, 0)`, its up axis is `(0, cos p, -sin p)`, and its forward
axis is `f = (0, -sin p, -cos p)`. For a corner at offset `r` from the centre,
`a = r.x`, `b = r.y cos p - r.z sin p`, `c = r.f`, and at distance `d` its
depth is `d + c`. The corner is inside the fill when
`|a| <= fill * tanH * (d + c)` and `|b| <= fill * tanV * (d + c)`, where
`tanV = tan(vFov / 2)` and `tanH = tanV * aspect`. Solving each inequality for
`d` gives a closed form, so there is no iteration:

`d = max over the 8 corners of { |a| / (fill * tanH) - c, |b| / (fill * tanV) - c, NEAR_CLEARANCE - c }`

The term that attains the maximum is reported as `limitedBy`. On a portrait
phone the width term wins, so the instruments span the width. In landscape the
height term wins. A non-positive or non-finite `aspect` is treated as 1.
`scene.ts` calls it after `setInstruments` and in `resize`, using
`Box3.setFromObject(root)` converted to plain numbers (Req 17.2), and it
replaces `fovFor`, which is deleted along with its test. The vertical field of
view is a constant 40 degrees. The Camera_Frame uses the instruments' box only,
not the dancers, so dancers never shrink the instruments. They stand behind
and, from the raised camera, appear above the instruments, where portrait
screens have spare height. In landscape the height limits the framing and
dancers may be cropped at the top, which is accepted.

`platformFor(box, margin = 0.25, backExtent = 0)` returns the platform box:
the box footprint grown by `margin` (at most 0.3) on every side and by
`backExtent` extra towards the back, `y` from `-0.12` to `0`. `scene.ts`
replaces the 14 by 10 ground plane with one `BoxGeometry` platform, a dark
`MeshStandardMaterial`, and `Fog` so anything beyond it falls into the dark
background. `backExtent` is `BACK_GAP + rows * ROW_GAP` while dancers are on,
and `0` otherwise (Req 17.3).

**Touch targets** (Req 17.4, 17.5): UI buttons use `min-width` and
`min-height` of 44 px (the existing `button` rule already does; the new cards
use 72 px). For 3D Targets, `hitAreaPx(projectedPx, pitchPx, minPx = 44)`
returns `min(max(projectedPx, minPx), pitchPx)` for the width, where
`pitchPx` is the distance to the nearest neighbouring Target, and
`max(projectedPx, minPx)` for the height. After each Camera_Frame update the
Stage computes each playable mesh's projected size and, where the result is
larger than the projected size, adds an invisible hit proxy mesh (same
`userData.targetId`, `material.visible = false`, scaled up by the ratio) to the
raycast list. Three.js raycasting ignores `visible`, so proxies are hit
without being drawn. With the proxies sized to the neighbour pitch, adjacent
proxies never overlap. A dense instrument, such as a 24-key xylophone on a
360 px wide screen, has a pitch below 44 px, and then the hit area is the full
pitch; the docs state this limit (Req 17.5 says "up to the spacing").

### Playful effects (`src/lib/stage/fx.ts`) (Requirement 17.8 to 17.10)

```typescript
export const MAX_SPARKS = 48;      // total live particles
export const SPARK_LIFE_MS = 600;  // Req 17.9
export const RIPPLE_MS = 450;
export interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; ageMs: number }
export function spawnSparks(
  live: readonly Spark[], origin: readonly [number, number, number],
  count: number, seed: number, reducedMotion: boolean,
): Spark[];                                  // [] added when reducedMotion; total capped at MAX_SPARKS, oldest dropped
export function stepSparks(live: readonly Spark[], dtMs: number): Spark[]; // ages, applies gravity, drops ageMs >= SPARK_LIFE_MS
export function sparkAlpha(ageMs: number): number;       // 1 at 0, linear to 0 at SPARK_LIFE_MS, in [0, 1]
export function rippleFrame(ageMs: number): { scale: number; alpha: number }; // scale 1 to 2.2, alpha 1 to 0 over RIPPLE_MS

export const BEAT_BASE = 0.5, BEAT_MAX = 1.8;
export function beatPulse(nowMs: number, bpm: number, energy: number, idle: boolean, reducedMotion: boolean): number; // in [0, 1]
export function beatLightIntensity(pulse: number, base?: number, max?: number): number; // base + (max - base) * clamp01(pulse)
```

`spawnSparks` is deterministic for a given `seed` (a small linear congruential
generator), so tests need no randomness control. Sparks are one `Points`
object with a fixed 48-vertex `BufferGeometry` and an additive `PointsMaterial`,
updated in place each frame, so there is no per-hit allocation. The ripple is
a pool of 6 `RingGeometry` meshes laid flat on the hit Target, driven by
`rippleFrame`. `beatPulse` is `0` for `reducedMotion`, `idle`, or
non-finite or non-positive `bpm`; otherwise, with `beat = 60000 / bpm` and
`phase = (nowMs mod beat) / beat`, it is `clamp01(energy) * (1 - phase)^2`, a
sharp rise at each beat and a decay to the next. The Beat_Light is one
non-shadow `PointLight` above the stage whose intensity is
`beatLightIntensity(pulse)`; the sun and hemisphere lights are unchanged. In
reduced motion the Beat_Light stays at `BEAT_BASE` and no spark or ripple is
created (Req 17.8).

### Interface (`src/lib/views/`) (Requirement 17.4, 17.6, 17.7)

- `InstrumentPicker.svelte` (extracted from `App.svelte`): a responsive grid of
  Instrument_Cards, `min-width: 72px; min-height: 72px`, each with an inline SVG
  silhouette from `src/lib/icons.ts` (six simple path strings: drum, xylophone,
  flute, adungu, akogo, enkwanzi), the name (TBC mark kept) and the English
  subtitle. `aria-pressed`, the disabled state, the limit message, and the
  drum parameter note keep their current behaviour. Under reduced motion the
  cards have no hover or press transition.
- `SettingsDrawer.svelte`: one gear button (44 px) opens a panel
  (`role="dialog"`, labelled, closes on Escape, on a second tap of the button,
  and on a tap outside; focus moves into the panel on open and back to the
  button on close). It holds: dancer mode (Off, Lead pair, Full group), dancer
  choice (Both, Male, Female), Background_Singers on/off, motion (System,
  Reduce), language (EN, LG), and Battery saver. Each control is at least
  44 px. The loose Singers button and the EN/LG buttons leave the header; the
  Play, Learn, and About buttons stay as the mode nav. Strings come from
  `data/i18n.json` (Luganda TBC).
- The drawer slide is the only animation and is disabled under reduced motion.

`App.svelte` passes `settings.dancers`, `settings.batterySaver`, the effective
reduced-motion flag, and a `grooveSource: () => { groove, msSinceHit }`
callback to `Stage3D.svelte`, which forwards them to the stage handle
(`setDancers`, `setBatterySaver`, `setGrooveSource`, and the existing
`setPresentation`). `StageHandle` gains these three methods and an `onDancerFail`
option. `GhostDancer.svelte` is mounted when
`(viewMode === 'fallback' || dancerFailed) && settings.dancers.mode !== 'off'`.

### Silhouette_Dancer (`src/lib/views/GhostDancer.svelte`, `src/lib/dancer.ts`) (Requirement 15.15)

The canvas dancer keeps its timing, groove, fade, and reduced-motion logic and
changes only how the figure is drawn: instead of one-pixel lines it fills
rounded shapes. A pure function `silhouetteShapes(pose, w, h)` in `dancer.ts`
returns `{ x1, y1, x2, y2, width }[]` for the torso (wide, tapered), a hip
block, upper and lower arms and legs (width falling from `0.075` to `0.05` of
the figure height towards the hands and feet), and a head circle as a
zero-length shape with the head diameter. `draw` strokes each shape with
`lineCap = 'round'` and the shape's width in one filled colour, with a soft
`shadowBlur` glow and a faint radial gradient behind the figure. The result is
a solid, rounded body with no face, clothing, or symbols. Figure size and
position are unchanged (60% of the area height, centre-rear).

### Devpost sync hook (`.kiro/hooks/devpost-submission-sync.json`) (Requirement 18)

Three entries share one prompt: triggers `PostFileSave`, `PostFileCreate`, and
`PostFileDelete`, each with the same `matcher`, which is tested against the file
path:

```
(^|[\\/])(src|data|docs|\.kiro[\\/]specs)[\\/](?!.*devpost-submission\.md$)
```

The negative lookahead keeps a write to `docs/devpost-submission.md` from
matching, which prevents a loop (Req 18.1, 18.8). Action type `agent`; the
prompt tells the agent to:

1. Stop at once if the changed file is `docs/devpost-submission.md`.
2. Run `git diff --stat` once. If the change is only tests, formatting, or
   comments, stop without editing (Req 18.7).
3. Call the Devpost MCP `get_submission_requirements` for `kiroween`. If the
   call fails, change nothing and report the failure (Req 18.6).
4. Update `docs/devpost-submission.md` only: one row per current form field with
   its id, required flag, and answer; add rows for new fields, remove rows for
   fields no longer on the form, and refresh the answers that depend on the
   project (description, built with, how Kiro was used, what was built, tests,
   budget numbers) from the repository (Req 18.2).
5. Never fill personal or eligibility fields: country, age of majority,
   eligible jurisdiction, submitter type, organisation, employer, personal
   opinions, bonus-prize choices, registration history. Keep or add
   **USER MUST FILL** on each (Req 18.3).
6. State only facts the repository verifies; mark anything else TBC and follow
   the culture-and-ethics steering file (Req 18.4).
7. Edit no other file (Req 18.5).

Each save costs one agent turn, so step 2 keeps trivial saves cheap. The hook
is a configuration file, so it gets a schema-and-content example test (valid
JSON, the three triggers, the matcher accepts `src/lib/x.ts`,
`data/tunings.json`, `docs/future-work.md`, `.kiro/specs/a/tasks.md`, and
rejects `docs/devpost-submission.md`), not a property test.

### Budget rows added to `steering/tech.md` (stated here; the task list edits the file)

| Metric | Limit | Validates |
|---|---|---|
| Dancer assets, 3 `.glb` files total | ≤ 3 MB | Requirement 16.5, 17.12 |
| Stage frame time with dancers on Reference_Device, median | ≤ 16.7 ms (60 fps target) | Requirement 17.11 |
| Stage frame time with dancers on Reference_Device, 95th percentile | ≤ 33.3 ms (30 fps floor) | Requirement 17.11 |

`check-budget.ts` enforces only the first row (a build-time size). The two
frame-time rows are measured by hand on the Reference_Device with the Chrome
performance panel and recorded in `docs/performance.md`, because they depend on
a real device. tech.md also gains a short "Frame cap" note: 60 fps by default,
30 fps in battery saver, when slow (average over 24 ms across 60 frames), or
while the groove is quiet. The existing rows, including the 250 KB 3D chunk and
the 5 MB precache, stay unchanged; the 3D chunk now includes the loader, the
meshopt decoder, and `SkeletonUtils` (loaded by dynamic import, counted in the
`STAGE` sum). The measured size was 134.6 KB before this iteration.

### Budget and bundle checks for the 3D chunk (`scripts/check-budget.ts`, `vite.config.ts`)

`WebGLRenderer` is the largest piece of three.js and is not removable by
tree-shaking, so the 250 KB gzip chunk limit is the main risk of this
iteration. Mitigations:

- Only named imports from `three` (above), no addons.
- Vite's default build tree-shakes `three`. No `manualChunks` rule splits it,
  so the Stage code and three.js form one lazy chunk.
- `check-budget.ts` currently compares each non-shell JS chunk with the
  limit separately. If Vite ever splits the lazy code into several chunks,
  each could pass alone while the total exceeds the Budget. The checker is
  changed to sum the gzip size of all non-shell JS (`STAGE` entry = sum), which
  is a small edit in `measureDist` and keeps `checkBudget` untouched. The
  existing property for `checkBudget` (Property 16) is unaffected.
- Precache total (5 MB) is unaffected by the 3D chunk's size at this scale
  but still counts it.
- If the measured chunk is over 250 KB, the fallbacks in order are: drop
  shadows (remove `PCFSoftShadowMap` and the shadow code), then reduce the
  number of material variants. The budget values in `tech.md` stay unchanged.
  The measured size is recorded in `docs/performance.md`.

### New modules (summary)

| File | Purpose | Tested by |
|---|---|---|
| `data/drums.json` | Synthesis_Parameters, status TBC | Properties 24 to 26 |
| `src/lib/audio/drum-params.ts` | `validateDrumParams`, `loadDrumParams`, `modeGains` | Properties 24 to 26 |
| `src/lib/audio/synth/drum.ts` | Modal oscillator bank + rattle grains | manual listen, unit test of grain schedule |
| `src/lib/keymap.ts` | `assignHandKeys`, `applyKeys`, `keyLabel` | Properties 27, 28 |
| `src/lib/picker.ts` | `toggleActive` | Property 29 |
| `src/lib/groove.ts` | `analyzeGroove`, `scheduleResponse` | Properties 30 to 32 |
| `src/lib/audio/synth/singers.ts` | Formant voice, 2-voice pool | Property 33 |
| `src/lib/dancer.ts` | `dancerPose`, `dancerFrame`, `advancePhase` | Properties 34, 35 |
| `src/lib/stage/layout.ts` | `layoutSlots` | Property 35 |
| `src/lib/stage/*`, `GhostDancer.svelte`, `Stage3D.svelte` | three.js and canvas wiring | example tests, budget check, manual |
| `src/lib/settings.ts` | `parseSettings`, `serialiseSettings`, defaults | Property 39 |
| `src/lib/stage/dancers.ts` | `pickClip`, `playbackRate`, `placeDancers`, loader, rigs, Spirit_Material | Properties 36 to 38, 40; example tests |
| `src/lib/stage/garments.ts` | `garmentSpec`, `buildGarment` (code-built kanzu and gomesi shapes, TBC) | Property 48 |
| `src/lib/stage/frame.ts` | `fitCameraToBox`, `platformFor`, `hitAreaPx` | Properties 41, 42, 46 |
| `src/lib/stage/fx.ts` | sparks, ripple, beat pulse, `frameCapFor`, `shouldRenderFrame` | Properties 43 to 45 |
| `src/lib/dancer.ts` (`silhouetteShapes`) | filled silhouette geometry | Property 47 |
| `src/lib/views/InstrumentPicker.svelte`, `SettingsDrawer.svelte`, `src/lib/icons.ts` | cards and drawer | example tests, a11y hook |
| `data/dancers.json` | clip table, character sources | `validateDancerData` unit test |
| `scripts/build-dancers.ts` | asset pipeline | run by hand; output sizes checked by `check-budget.ts` |
| `.kiro/hooks/devpost-submission-sync.json` | Devpost sync | example test of the file |

### Budget Checker (`scripts/check-budget.ts`, build-time only)

```typescript
export interface BundleSize { name: string; bytes: number; }
export interface BudgetLimits { [bundleName: string]: number; }
export function checkBudget(sizes: BundleSize[], limits: BudgetLimits):
  { ok: true } | { ok: false; name: string; bytes: number; limit: number };
```

Run after `vite build`; on `ok: false` the script prints the offending
bundle and exits 1 (Requirement 6.3).

## Iteration 4: mobile layout, stable instrument size, adungu strings, Arrange mode (Requirements 19 to 22)

Read first: `App.svelte`, `InstrumentPicker.svelte`, `RecordBar.svelte`,
`Stage3D.svelte`, `scene.ts`, `layout.ts`, `frame.ts`, `builders/adungu.ts`,
`builders/common.ts`, `settings.ts`, `key-router.ts`. Facts taken from that
code: the `.app` column uses `min-height: 100dvh` and the Stage has
`min-height: max(360px, 62dvh)`, so the page grows past the viewport and the
record bar (rendered after `main`) sits below the fold; `layoutSlots(count)`
puts up to three instruments in one row, and `fitCameraToBox` fits that whole
row into the canvas width; the adungu strings are `BoxGeometry(1, 0.035,
0.035)` meshes and the neck is 8 box segments; `Settings` has no layout field;
`App.svelte` owns the window key router and passes `lit` to the Stage.

### Design decisions

| Decision | Choice | Why |
|---|---|---|
| Compact switch | `COMPACT_MAX_WIDTH = 700`; `isCompact(width)`; `watchCompact(onChange)` over `matchMedia('(max-width: 699.98px)')`, same shape as `watchReducedMotion`; CSS uses the same media query | One tested boundary; the rune only chooses chip or card markup. |
| One-screen layout | In Compact_Layout and Play mode `.app` is `height: 100dvh; overflow: hidden`, a flex column: header row, chip strip, Stage (`flex: 1 1 0; min-height: 0`), record bar (`position: sticky; bottom: 0; padding-bottom: env(safe-area-inset-bottom)`). The old Stage `min-height` rules apply only to the wide layout | The Stage absorbs the leftover height; nothing can push the record bar off screen. Below 480 px viewport height the page may scroll (stated in 19.1). |
| Record bar before the engine exists | Unchanged: it renders once the engine exists (first tap). The TapToStart overlay covers the screen until then | The audio context needs the first gesture (Req 3.5); no new state. |
| Portrait layout | One column front to back, rows `ROW_PITCH_Z = 0.6` apart, x offset alternating `-STAGGER_X, +STAGGER_X` (`0.15`), first active instrument at the front | Each instrument keeps the full canvas width; the camera pitch compresses the depth. |
| Landscape layout | One row as before (pitch `BASE_FOOTPRINT + SLOT_GAP`) | Matches the user decision. |
| Size guarantee | Size_Floor table (measured), not 70% | The 70% target is not reachable for three instruments by geometry, see below. |
| Arrange state owner | `Stage3D.svelte` holds the toolbar and a `$bindable` `arranging`; `App.svelte` reads it to suspend the key router and Learn press handler | The toolbar belongs on the Stage; App must stop play keys. |
| Stored layout | New `layout` field of `Settings`, same key `omuziki.settings.v1`; a missing field takes the default, so old records stay valid | No migration. |
| Camera model | Base `fitCameraToBox` frame (yaw 0, pitch 28, zoom 1) plus a user view; `orbitPosition(frame, view)` places the camera on a sphere around the frame target at `distance * zoom` | Containment (Req 17.1) keeps its guarantee at the default view; orbiting never changes the box fit. |
| When the frame is recomputed | On commit (pointer up, rotate step, key move, reset), `setInstruments`, `resize`; never during a drag | The camera would otherwise zoom while the user drags. Orbit and zoom do not refit. |
| Dancers during a drag | Re-placed on commit only | Re-building dancer rigs every pointer move is too costly; a short overlap while dragging is accepted. |
| Arrange on Fallback_View | None | The Fallback_View is 2D and has no 3D space to arrange. |

### Mobile layout (Requirement 19)

`src/lib/ui/viewport.ts`:

```typescript
export const COMPACT_MAX_WIDTH = 700;
export function isCompact(widthPx: number): boolean;            // widthPx < COMPACT_MAX_WIDTH; NaN and negative -> false
export function watchCompact(onChange: (compact: boolean) => void): () => void;
```

`App.svelte` keeps a `compact` rune from `watchCompact`, adds class `compact` to
`.app`, and passes `compact` to `InstrumentPicker`. The header becomes one row:
the title shrinks (`min-width: 0; overflow: hidden; text-overflow: ellipsis`,
and is visually hidden below 360 px), then the three mode buttons, then the
settings gear (`SettingsDrawer` is unchanged). `InstrumentPicker.svelte` renders
chips when `compact`: a `ul` with `display: flex; overflow-x: auto;
scroll-snap-type: x proximity`, each chip a button `min-height: 44px;
min-width: 44px` with the existing icon, `tr(labelKey)`, and the TBC `abbr`;
the English subtitle is hidden. Notes (limit message, disabled reason, drum
note) move into one `p[role=status]` line below the strip that is `display:
none` while empty. `RecordBar.svelte` gets `flex-wrap: nowrap`, button padding
`0 0.6rem`, `flex: 1 1 auto`, and the status text becomes `text-overflow:
ellipsis` on one line with the full text kept in an `aria-live` region. The wide
layout keeps the card grid unchanged. Learn and About are not wrapped in the
100dvh container.

### Instrument size by aspect ratio (Requirement 20)

`src/lib/stage/layout.ts` (pure, imports `frame.ts` only for the test model):

```typescript
export const BASE_DEPTH = 0.5;      // footprint depth, scene units. TODO(cultural-review): proportions TBC
export const ROW_PITCH_Z = 0.6;     // BASE_DEPTH + 0.1 gap
export const STAGGER_X = 0.15;
export const DEFAULT_ASPECT = 1.6;  // used when a caller passes no aspect: keeps the old row behaviour
export interface Slot { x: number; z: number; rotY: number; scale: number; footprintWidth: number; footprintDepth: number }
export function layoutSlots(count: number, aspect = DEFAULT_ASPECT): Slot[];
export const SIZE_FLOOR: Record<'portrait' | 'landscape', Record<1 | 2 | 3, number>>;
```

`layoutSlots` clamps `count` to 1..3 and treats a non-finite or non-positive
`aspect` as `DEFAULT_ASPECT`. For `aspect >= 1` it returns the row of
Iteration 3. For `aspect < 1` slot `i` has `z = ((n - 1) / 2 - i) * ROW_PITCH_Z`
(index 0 is the front row) and `x = 0` for one instrument, otherwise
`x = (i % 2 === 0 ? -1 : 1) * STAGGER_X`. Every slot has `rotY = 0`,
`scale = 1`, `footprintWidth = BASE_FOOTPRINT`, `footprintDepth = BASE_DEPTH`.
Two slots never overlap: in a row the x distance is `BASE_FOOTPRINT + SLOT_GAP`,
and in a column the z distance is `ROW_PITCH_Z >= BASE_DEPTH`.

**Why not 70%.** The camera fits the box of all instruments, so a row of three
(width 3.9) in landscape and a column of three (depth 1.7 plus height) in
portrait must be smaller than one instrument alone, which is fitted to its own
box. A numeric experiment with the same `fitCameraToBox` and `projectToNdc`
(box width 1.2, height 0.8 to 1.6, depth 0.3 to 0.5, aspect 0.4 to 2.4, default
camera) gave these worst-case ratios of the smallest instrument's projected
width to its alone width with the layout above:

| Case | Worst measured | Size_Floor (spec) |
|---|---|---|
| portrait, 2 instruments | 0.65 | 0.60 |
| portrait, 3 instruments | 0.55 | 0.50 |
| landscape, 2 instruments | 0.475 | 0.45 |
| landscape, 3 instruments | 0.289 | 0.27 |

The floors sit 0.02 to 0.05 under the measured values. Three instruments in
landscape cannot be better than about 0.29 whatever the arrangement; a short
instrument shown alone is height-limited and large, which is why the ratio is
low. The old behaviour (everything fitted into the width in a row) gave about
0.3 in portrait. The property test (Property 57) reports the measured minimum, so
if an implementation constant changes, the floors stay as the contract and the
constants are tuned, never the floors. Perspective makes the rear row smaller
than the front row; the test takes the smallest width over the instruments.

### Realistic adungu (Requirement 21)

New pure file `src/lib/stage/builders/adungu-spec.ts` (no three.js import):

```typescript
export const STRING_RADIUS = 0.005;        // final scene units, inside 0.004..0.006
export const STRING_COLOR = 0xe8dcc0;       // light gut/nylon, plain colour. TODO(cultural-review)
export const STRING_ROUGHNESS = 0.35;       // slight sheen
export const STRING_VIB_MS = 400;
export const STRING_VIB_HZ = 14;            // visual rate; not the pitch
export const STRING_AMP = 0.012;            // scene units, at mid-string
export interface Pt { x: number; y: number }
export function neckAt(t: number): Pt;                       // quadratic Bezier of the neck, t in [0, 1]
export interface StringSpec { pegT: number; peg: Pt; holder: Pt; length: number; radius: number }
export function stringSpec(i: number, n: number, innerScale: number): StringSpec;
export function stringOffset(u: number, ageMs: number, reducedMotion: boolean): number;
```

`stringSpec(i, n, innerScale)` places string `i` of `n` (`f = i / (n - 1)`, or 0.5 for one string) with
`pegT = 0.95 - 0.55 f`, `peg = neckAt(pegT)`, and a holder on the soundboard at
`x = -0.45 + 0.8 f`, `y = TOP + 0.02`; `length` is the peg to holder distance;
`radius = STRING_RADIUS / innerScale` (clamped so `radius * innerScale` stays in
`[0.004, 0.006]`). `stringOffset(u, ageMs, reduced)` is `0` when `reduced`,
`ageMs < 0`, or `ageMs >= STRING_VIB_MS`; otherwise
`STRING_AMP * sin(pi u) * (1 - ageMs / STRING_VIB_MS)^2 * cos(2 pi STRING_VIB_HZ ageMs / 1000)`,
with `u` clamped to `[0, 1]`.

`adungu.ts` changes: (1) the neck is one `TubeGeometry` along a
`QuadraticBezierCurve3` built from the same three control points, 32 tubular and
8 radial segments, radius 0.03, wood material; (2) a Tuning_Peg per string: a
`CylinderGeometry(0.018, 0.018, 0.1, 8)` along z at `peg` (decorative); (3) a
String_Holder: a thin `BoxGeometry` bar across the soundboard at the holder
height (decorative); (4) each string is a `CylinderGeometry(r, r, 1, 6, 12, true)`
with `r = stringSpec(...).radius`, light colour, `roughness 0.35`, no texture,
its own emissive material (`glow: true`) so a hit lights only that string,
oriented and scaled from the peg to the holder, tagged with the Target id. The
inner scale is measured first: the builder takes the box of the non-string parts
(bowl, board, neck, base; the strings lie inside it), computes
`s = BASE_FOOTPRINT / width`, builds the strings with `stringSpec(i, n, s)`, then
calls `fit(inner, 1.6)`, which applies the same `s`. Each string mesh stores
`userData.vibrate(ageMs, reduced)`, which rewrites the cylinder's vertices from a
saved copy of the rest positions, moving each vertex sideways (perpendicular to
the string, in the instrument plane) by `stringOffset(u, ageMs, reduced)` with
`u` the position along the string. The geometry has 13 rings of 7 vertices, so a
call touches under 100 vertices per string. Hit proxies are built by the existing
`rebuildProxies`/`hitAreaPx` from the string's rest box, so thin strings keep a
44 px wide hit area up to the neighbour pitch (Req 21.7). The shapes carry the
`TODO(cultural-review)` comment and `docs/instrument-notes.md` lists them as TBC.

### Arrange mode (Requirement 22)

`src/lib/stage/arrange.ts` (pure, no three.js):

```typescript
import type { PickerId } from '../picker';
export interface Placement { x: number; z: number; rotY: number }   // rotY in degrees, (-180, 180]
export interface CameraView { yaw: number; pitch: number; zoom: number }
export interface Layout { items: Partial<Record<PickerId, Placement>>; camera: CameraView }

export const ARENA = { minX: -2.4, maxX: 2.4, minZ: -1.2, maxZ: 1.2 } as const; // Arrange_Area, for footprint centres' extents
export const MIN_GAP = 0.1;                 // minimum clear gap between footprints
export const ROTATE_STEP = 15;              // degrees
export const MOVE_STEP = 0.1;               // scene units, keyboard
export const YAW_MAX = 60, PITCH_MIN = 12, PITCH_MAX = 60, ZOOM_MIN = 0.6, ZOOM_MAX = 1.6;
export const DEFAULT_VIEW: CameraView;      // yaw 0, pitch CAMERA_PITCH_DEG (28), zoom 1
export const DEFAULT_LAYOUT: Layout;        // items {}, DEFAULT_VIEW

export function footprintHalf(rotY: number): { hx: number; hz: number };   // half extents of the rotated 1.2 x 0.5 rectangle
export function normaliseDeg(deg: number): number;                          // into (-180, 180]
export function clampToPlatform(p: Placement, area?: typeof ARENA): Placement; // keeps the rotated footprint inside the area
export function separate(items: readonly Placement[], gap?: number): Placement[]; // pushes apart; same length, same order
export function settle(items: readonly Placement[]): Placement[] | null;   // up to 16 rounds of separate then clamp; null if constraints still fail
export function applyTwist(rotY: number, angleDeltaDeg: number): number;   // normaliseDeg(rotY + delta)
export function snapRotation(deg: number, step?: number): number;          // nearest multiple of step, normalised
export function orbitClamp(view: CameraView): CameraView;                   // field-wise clamp; non-finite field -> default
export function orbitPosition(frame: { target: V3; distance: number }, view: CameraView): V3;
export function gestureDelta(prev: [Pt, Pt], cur: [Pt, Pt]): { angleDeg: number; scale: number }; // twist and pinch from two pointers
export function defaultPlacements(ids: readonly PickerId[], aspect: number): Placement[]; // from layoutSlots
export function resolvePlacements(ids: readonly PickerId[], layout: Layout, aspect: number): Placement[]; // saved entry else default slot, then settle (default if null)
export function parseLayout(raw: unknown): Layout;                          // never throws
export function serialiseLayout(layout: Layout): string;                    // JSON
export type ArrangeKey =
  | { type: 'move'; dx: number; dz: number } | { type: 'rotate'; deg: number }
  | { type: 'cycle'; dir: 1 | -1 } | { type: 'exit' };
export function arrangeKeyAction(code: string, shift: boolean): ArrangeKey | null;
export function nextSelection(ids: readonly PickerId[], current: PickerId | null, dir: 1 | -1): PickerId | null | 'leave';
```

`footprintHalf(rotY)` returns `hx = |cos r| 0.6 + |sin r| 0.25` and
`hz = |sin r| 0.6 + |cos r| 0.25`, the bounding half extents of the rotated
rectangle. `clampToPlatform` clamps `x` into `[minX + hx, maxX - hx]` and `z` into
`[minZ + hz, maxZ - hz]`. Two footprints are apart when `|dx| >= hxA + hxB + gap`
or `|dz| >= hzA + hzB + gap`. `separate` repeats up to 32 passes; in each pass
every overlapping pair moves apart by half of the smaller penetration on that
axis each (index order breaks ties; identical positions split along x); inputs
that already satisfy the rule are returned unchanged, so the function is
idempotent. `settle` alternates `separate` and `clampToPlatform` up to 16 rounds
and returns `null` if the result still breaks either rule; callers then keep the
previous placements (Req 22.12). `gestureDelta` returns the change of the angle
of the line through the two pointers (degrees) and the ratio of their distances;
with a zero distance it returns scale 1. `arrangeKeyAction`: arrow keys give a
`move` of `MOVE_STEP` (x for Left/Right, z for Up/Down, Up meaning away from the
camera), `BracketLeft` and `BracketRight` give `rotate` of `-15` and `+15`, `Tab`
gives `cycle` with `dir = shift ? -1 : 1`, `Escape` gives `exit`, anything else
`null`. `nextSelection` moves through `ids` and returns `'leave'` after the last
(or before the first), so Tab never traps focus.

`parseLayout(raw)` accepts an unknown value. For `items` it keeps an entry only
if its key is one of the six picker ids and `x`, `z`, `rotY` are finite numbers;
it clamps `x`,`z` into the Arrange_Area through `clampToPlatform` and normalises
`rotY`. For `camera` it validates each field (finite number) and clamps it to
its range; a missing or non-finite field takes the default. Anything else gives
`DEFAULT_LAYOUT`. `serialiseLayout` is `JSON.stringify` of the canonical form
(items in picker id order), so `parseLayout(JSON.parse(serialiseLayout(l)))`
equals any layout that is already in range.

**Settings.** `Settings` gains `layout: Layout`; `DEFAULT_SETTINGS.layout =
DEFAULT_LAYOUT`; `parseSettings` calls `parseLayout(obj.layout)`; the key stays
`omuziki.settings.v1`. `settings.ts` imports `arrange.ts`, not the reverse. The
layout holds numbers and picker ids only, no personal data (Req 22.13).

**Scene (`scene.ts`).** `StageOptions` gains `onLayoutChange?(layout: Layout): void`.
`StageHandle` gains:

```typescript
setArrangeMode(on: boolean): void;       // on: suspends the PointerRouter, releases held Targets, shows ring
setLayout(layout: Layout): void;         // applies saved placements and camera; does not call onLayoutChange
resetLayout(): void;                     // default slots, rotation 0, DEFAULT_VIEW; calls onLayoutChange(DEFAULT_LAYOUT)
rotateSelected(deltaDeg: number): void;  // used by the rotate buttons and keys, snapped to ROTATE_STEP; commits
moveSelected(dx: number, dz: number): void; // keyboard move; commits via settle
selectNext(dir: 1 | -1): PickerId | 'leave'; // Tab cycling
selected(): PickerId | null;
```

Placement flow: `setInstruments` builds each instrument group, tags it
`userData.pickerId`, keeps `placements = resolvePlacements(ids, layout, aspect)`,
and sets `group.position = (x, 0, z)` and `group.rotation.y = rotY * pi / 180`;
`resize` recomputes the placements only for ids without a saved entry (a saved
entry never moves on rotation of the phone, Req 20.4). `refit()` then frames the
arranged box with `fitCameraToBox` and places the camera with `orbitPosition`
using the current view. Pointer handling while arranging (the router is skipped):
`pointerdown` on an instrument (a ray against `root` descendants, nearest first,
mapped to `userData.pickerId`) selects it and starts a drag with the grab offset
on the floor plane `y = 0`; `pointerdown` on empty space starts an orbit; a second
pointer cancels a drag or an orbit and starts a two-pointer gesture where
`gestureDelta` feeds `applyTwist` to the selected instrument (if any) and the
zoom of the camera view; `pointermove` updates one candidate placement and calls
`settle` on all placements, applying the result only when it is not `null`;
`pointerup` and `pointercancel` commit (snap rotation if a twist ran, `refit()`,
`onLayoutChange`). Orbit changes `yaw += dx * 0.4` and `pitch += dy * 0.4`
degrees per pixel, then `orbitClamp`; wheel and pinch change `zoom`
multiplicatively, then `orbitClamp`; orbit end calls `onLayoutChange` without a
refit. A selection ring (a `RingGeometry` mesh flat on the floor, radius
`footprintHalf` x 1.1, one material) follows the Selected_Instrument; under
reduced motion nothing eases: the camera and placements jump to the new values and
the ring appears without a fade. Hit proxies and the Hit_Ray play path are not
consulted while arranging. `canvas.style.touchAction = 'none'` already holds.

**Stage3D.svelte** owns the toolbar: an Arrange toggle (`aria-pressed`), and,
while on, rotate left, rotate right, and Reset layout buttons (44 px, labels from
`i18n`) as an overlay at the bottom of the Stage (it does not take layout
height), plus a polite live region for the Selected_Instrument. It exposes
`arranging` as `$bindable`, forwards `layout` and `onLayoutChange`, and adds a
`keydown` handler on the Stage region (`role="group"`, `tabindex="0"`) that maps
`arrangeKeyAction` to the stage calls and prevents default only for handled keys;
Tab uses `selectNext` and lets the browser move focus when it returns `'leave'`.
The hidden per-Target buttons ignore Enter and Space while `arranging`. Key_Labels
are hidden while arranging because play keys are suspended.

**App.svelte** keeps `arranging` and `settings.layout`, passes them to
`Stage3D`, saves `onLayoutChange` results into `settings.layout` (the existing
`$effect` persists them), makes the key router's `resolve` return `undefined`
while `arranging`, calls `router.releaseAll()` when it becomes true, and sets
`arranging = false` when `mode !== 'play'` or the view falls back to 2D.

### New and changed modules (Iteration 4)

| File | Purpose | Tested by |
|---|---|---|
| `src/lib/ui/viewport.ts` | `isCompact`, `watchCompact` | example tests |
| `src/lib/stage/layout.ts` (amended) | `layoutSlots(count, aspect)`, `SIZE_FLOOR` | Properties 35 (amended), 57 |
| `src/lib/stage/arrange.ts` | placements, clamp, separate, settle, twist, snap, orbit, layout parse, key actions | Properties 49 to 56; example tests |
| `src/lib/stage/builders/adungu-spec.ts` | `stringSpec`, `stringOffset`, `neckAt` | Properties 58, 59 |
| `src/lib/stage/builders/adungu.ts` | tube neck, pegs, holder, thin strings with `userData.vibrate` | example test in `stage.test.ts` |
| `src/lib/settings.ts` (amended) | `layout` field | Property 39 (amended) |
| `src/lib/stage/scene.ts` | arrange input, placements, orbit camera, vibration loop | `stage-scene.test.ts` |
| `Stage3D.svelte`, `InstrumentPicker.svelte`, `RecordBar.svelte`, `App.svelte` | toolbar, chips, compact bar, layout wiring | example tests, a11y script |

## Iteration 5: Takes, transport, and loop composer (Requirements 23 to 25)

Read first: `src/lib/recorder.ts`, `src/lib/views/RecordBar.svelte`,
`src/lib/audio/engine.ts`, `src/App.svelte`, `src/lib/stage/scene.ts`,
`src/lib/groove.ts`. Facts taken from that code:

- `createRecorder(ctx, masterGain)` has `start()`, `stop(): Promise<Blob>`, and `dispose()`; `shareOrDownload(blob, baseName)` is the share path. `RecordBar.svelte` owns the recorder and plays the Blob through an `<audio>` element.
- `engine.playTarget(id, pos?)` creates the voice at `ctx.currentTime` through the synth factories (`createDrumVoice`, `createXylophoneVoice`, `createPluckVoice`, `createHeldPipeVoice`), each of which reads `ctx.currentTime` itself and returns a `Voice` whose `stop(releaseMs?)` also uses `ctx.currentTime`. `releaseTarget(id)` releases only the held flute and enkwanzi voices; for other Targets it does nothing. `recordHit` stamps the hit log with `performance.now()` and starts the singer timer for drums.
- `App.svelte` sends touch and pointer play through `onPlay` and `onRelease` (Stage and Fallback_View) and keyboard play through `createKeyRouter`, which also sets `lit[id]`. `Stage3D.svelte` turns changes of the `lit` prop into `stage.flash(id, on)` in an `$effect`, and `FallbackView` shows `lit` directly. So a second source of lit ids only needs to be merged into the `lit` prop.
- `scene.ts` `flash(targetId, on)` already presses the mesh down and sets the emissive glow; replay needs no change to `scene.ts`.
- The keymap rows use digits, letters, `;`, `,`, `.`, `/`; Space is free.

### Design decisions

| Decision | Choice | Why |
|---|---|---|
| Replay audio | Re-synthesise Note_Events through the Sound_Engine; Play never plays the Blob | Visual replay needs the events anyway, and one path is simpler. The Blob stays for Share and Download. |
| Export of a Take | Keep the Blob that the Recorder captured while recording | Exact, and costs no extra render pass. |
| Export of the Loop | Play the Loop for N repeats plus a 1000 ms tail while the Recorder captures `masterGain`, then stop | Reuses the Recorder; no offline render code. Costs real time, shown as a busy state. |
| Click track | A separate `clickGain` connected to `ctx.destination`, not to `masterGain` | The Recorder taps `masterGain`, so clicks never reach an export. |
| Clock | Every Transport timestamp is `ctx.currentTime * 1000` | One clock for recording, scheduling, and position, so a paused context also pauses the Transport. |
| Scheduling | `setTimeout` tick of 25 ms looks 100 ms ahead and creates voices with a start time in AudioContext seconds | Standard lookahead pattern; timer jitter below 100 ms never moves a note. |
| Voice start time | Each synth factory gains a trailing optional `when` (seconds, default `ctx.currentTime`); `Voice.stop(releaseMs?, at?)` gains `at` | Smallest change that gives future-scheduled notes and releases. |
| Hit log for scheduled hits | `playTarget(id, pos, when)` defers `recordHit` with a timer to the time the sound starts; `cancelScheduled()` clears those timers | `analyzeGroove` only counts hits that are not in the future, but the singer timer must not fire early. |
| Visual replay | `Replay_Sink.fire(event, whenSec)` plays the sound at `whenSec` and sets `replayLit[id]` through a timer of `(whenSec - ctx.currentTime) * 1000` ms; App passes `litAll` (keyboard `lit` merged with `replayLit`) to the Stage and the Fallback_View | One callback, the same flash mechanism as the keyboard; no change to `scene.ts` or `Stage3D.svelte`. |
| Auto-activate | `planActivation(current, needed)`; instruments the Take uses, first use first, up to 3; restore on end, stop, or never when the user toggles the Active_Set | The simpler choice of the two the user offered. |
| Source of the Transport | `Playback_Source` is `take` or `loop`; the Loop panel selects `loop` when it opens, the Take panel selects `take` | One set of buttons for both, as the user asked. |
| Layer recording position | A recording Layer starts the Loop at position `-barMs`; position 0 is the start of pass 0; the Layer records pass 0 | Existing Layers play only from 0, so the Count_In is silent apart from clicks, and the new Layer stays aligned with every pass. |
| Layer record while looping | Pressing Record layer restarts at the Count_In | Alignment is simple and predictable. |
| Pause while recording | Ignored for both Takes and Layers | A paused recording has no clear meaning. |
| Stop during a Layer recording | Discards the unfinished Layer | A partial Layer would not be a whole Loop_Length. |
| Tempo or length with Layers | Controls disabled until Clear all | Layers store milliseconds; changing the tempo would misalign them. |
| Space shortcut | Toggles Play and Pause (decided: handled, not skipped) when the key event does not come from an interactive element; ignored while recording and while Arrange_Mode is on | Space is not in the keymap, so there is no conflict; the interactive-element check keeps Space working as a button press. |
| Latency compensation | `latencyOffsetMs(outputLatency, baseLatency)` clamped to 0 to 150 ms is subtracted from each recorded time of a Layer | Players hear the click late by the output latency and press late by the same amount. Takes are not compensated. |
| Loop persistence | Yes: key `omuziki.loop.v1`, settings and Layers, separate from `omuziki.settings.v1`, validated field by field; Takes are not saved | A loop that is lost on reload is frustrating; the size is bounded (8 x 500 events). |
| Where the logic lives | `src/lib/session.ts` (plain TypeScript with `subscribe`) joins Transport, Scheduler, Takes, Loop, Recorder, and Replay_Sink; `App.svelte` mirrors its snapshot into a `$state` | Keeps `App.svelte` thin and the join testable with fakes. |
| Recorder bar in Compact_Layout | Row of four: Record, Play or Pause, Stop, More; More opens an overlay with the Take panel and the Loop panel | Requirement 19.5 amended; no page height added. |

### Take model (`src/lib/take.ts`)

Pure; no DOM, no audio.

```typescript
export type NoteType = 'down' | 'up';
export interface NoteEvent { t: number; targetId: string; type: NoteType }
export interface Take { id: number; durationMs: number; events: NoteEvent[] }

export const MAX_TAKES = 5;
export const MAX_TAKE_MS = 300_000;
export const MAX_TAKE_EVENTS = 4000;

export interface TakeDraft { startMs: number; events: NoteEvent[]; open: ReadonlySet<string> }
export function beginDraft(startMs: number): TakeDraft;
/** Returns a new draft. t = max(0, round(nowMs - startMs)). An `up` for a Target that is not open is ignored.
 *  A `down` for an open Target first adds an `up` at the same t. Nothing is added once the draft is full. */
export function recordEvent(d: TakeDraft, nowMs: number, targetId: string, type: NoteType): TakeDraft;
export function isDraftFull(d: TakeDraft, nowMs: number): boolean;      // MAX_TAKE_EVENTS or MAX_TAKE_MS reached
/** durationMs = clamp(round(nowMs - startMs), last event t, MAX_TAKE_MS); closes every open Target with an `up` at durationMs. */
export function finishDraft(d: TakeDraft, nowMs: number, id: number): Take;

/** Stable sort by t; clamp t into [0, endMs]; drop an `up` with no open `down`; insert an `up` before a `down`
 *  of an open Target; close every open Target with an `up` at endMs. Idempotent. */
export function normaliseEvents(events: readonly NoteEvent[], endMs: number): NoteEvent[];
/** Events with fromMs <= t < toMs, in order. Empty when toMs <= fromMs. */
export function eventsBetween(events: readonly NoteEvent[], fromMs: number, toMs: number): NoteEvent[];
export interface NotePair { targetId: string; downT: number; upT: number | null }
export function pairNotes(events: readonly NoteEvent[]): NotePair[];
export function addTake(takes: readonly Take[], take: Take): Take[];   // keeps the newest MAX_TAKES
export function neededPickers(events: readonly NoteEvent[], pickerOf: (targetId: string) => PickerId | undefined): PickerId[];
export function planActivation(current: readonly PickerId[], needed: readonly PickerId[]):
  { active: PickerId[]; unchanged: boolean; undisplayed: PickerId[] };
```

`planActivation` returns `unchanged: true` with `active` equal to `current` when
`needed` is empty or every id of `needed` is in `current`; otherwise `active` is
`needed.slice(0, MAX_ACTIVE)`, and `undisplayed` is `needed.slice(MAX_ACTIVE)`.
`pickerOf` is built in `App.svelte` from `targetsForPicker` over the full Target list.

### Transport (`src/lib/transport.ts`)

```typescript
export type TransportMode = 'idle' | 'recording' | 'playing' | 'paused';
export interface TransportState { mode: TransportMode; posMs: number; sinceMs: number }
export type TransportAction =
  | { type: 'record'; fromMs?: number }   // from idle, playing, or paused; position = fromMs ?? 0
  | { type: 'recordEnd' }                  // recording -> playing, position kept (a Layer was added)
  | { type: 'play' }                       // idle -> playing at 0; paused -> playing at posMs; else unchanged
  | { type: 'pause' }                      // playing -> paused; else unchanged (recording ignores it)
  | { type: 'toggle' }                     // playing -> pause; idle or paused -> play; recording unchanged
  | { type: 'stop' }                       // any -> idle at 0
  | { type: 'ended' };                     // playing -> idle at 0 (Take reached its duration)
export const IDLE: TransportState;         // { mode: 'idle', posMs: 0, sinceMs: 0 }
export function transport(s: TransportState, a: TransportAction, nowMs: number): TransportState;
export function positionAt(s: TransportState, nowMs: number): number;
  // playing or recording: posMs + max(0, nowMs - sinceMs); otherwise posMs
export interface SpaceInfo { code: string; repeat: boolean; ctrl: boolean; alt: boolean; meta: boolean; shift: boolean;
  targetTag: string; targetRole: string | null; editable: boolean }
export function spaceToggles(info: SpaceInfo, ctx: { mode: 'play' | 'learn' | 'about'; arranging: boolean; recording: boolean }): boolean;
export function formatTakePosition(posMs: number, durationMs: number): string;   // "0:07 / 0:12"
```

`transport` is pure and takes `nowMs` as an argument. It never throws; an action
that does not apply returns the same state object. `spaceToggles` is true only
for `code === 'Space'`, no repeat, no modifier, Play mode, not arranging, not
recording, an element that is not `button`, `a`, `input`, `select`, `textarea`,
`summary`, or has a role of `button`, `tab`, `switch`, `menuitem`, `link`,
`checkbox`, `radio`, `slider`, `spinbutton`, and not editable.

### Looper (`src/lib/looper.ts`)

```typescript
export const BPM_MIN = 60;  export const BPM_MAX = 180;  export const DEFAULT_BPM = 100;
export const BEATS_PER_BAR = 4;  export const BARS_CHOICES = [1, 2, 4] as const;
export const MAX_LAYERS = 8;  export const MAX_LAYER_EVENTS = 500;
export const LOOP_EPS_MS = 1;  export const EXPORT_TAIL_MS = 1000;
export const EXPORT_REPEATS_CHOICES = [1, 2, 3, 4] as const;  export const DEFAULT_EXPORT_REPEATS = 2;
export type Division = 'off' | 16;
export interface Layer { id: number; muted: boolean; events: NoteEvent[] }

export function clampBpm(x: unknown): number;                   // not a finite number -> 100; round; clamp 60..180
export function clampBars(x: unknown): 1 | 2 | 4;                // anything else -> 1
export function beatMs(bpm: number): number;                     // 60000 / clampBpm(bpm)
export function barMs(bpm: number): number;                      // 4 * beatMs(bpm)
export function loopLengthMs(bpm: number, bars: number): number; // clampBars(bars) * 4 * 60000 / clampBpm(bpm)
export function exportDurationMs(bpm: number, bars: number, repeats: number): number; // repeats * loopLengthMs + EXPORT_TAIL_MS
export function quantize(tMs: number, bpm: number, division: Division): number;
  // 'off' -> tMs; 16 -> round(tMs / step) * step with step = barMs(bpm) / 16
export function quantizeInLoop(tMs: number, bpm: number, bars: number, division: Division): number;
  // min(quantize(...), loopLengthMs - LOOP_EPS_MS), never below 0
export function latencyOffsetMs(outputLatencySec: unknown, baseLatencySec: unknown): number; // 0..150, finite
export function buildLayer(raw: readonly NoteEvent[], bpm: number, bars: number, division: Division): NoteEvent[];
  // drop t < 0 or t >= loopLength, slice the first MAX_LAYER_EVENTS, quantizeInLoop each t,
  // then normaliseEvents(events, loopLength - LOOP_EPS_MS)

export type ScheduledKind = 'down' | 'up' | 'click';
export interface ScheduledEvent { atMs: number; kind: ScheduledKind; targetId?: string; accent?: boolean; layerId?: number }
export function scheduleWindow(layers: readonly Layer[], loopMs: number, loopStartMs: number,
  fromMs: number, toMs: number): ScheduledEvent[];
  // For every pass k >= 0 and every event e of every unmuted layer with loopStartMs + k*loopMs + e.t in [fromMs, toMs):
  // one ScheduledEvent at that time. Sorted by atMs (stable by layer order, then event order). [] when toMs <= fromMs.
export function clickTimes(bpm: number, fromMs: number, toMs: number, loopStartMs: number): ScheduledEvent[];
  // one 'click' at every multiple of beatMs from loopStartMs - barMs (the Count_In) in [fromMs, toMs);
  // accent: true when (atMs - loopStartMs) is a multiple of barMs
export function addLayer(layers: readonly Layer[], events: NoteEvent[], id: number): { layers: Layer[]; added: boolean };
export function toggleMute(layers: readonly Layer[], id: number): Layer[];
export function deleteLayer(layers: readonly Layer[], id: number): Layer[];
export function clearLayers(): Layer[];
export function loopPositionLabel(posMs: number, bpm: number, bars: number): { countIn: number | null; bar: number; beat: number };
```

`scheduleWindow` works in Transport milliseconds. Position 0 is the start of pass
0 (`loopStartMs = 0` in the Session); a window that starts before 0 returns
nothing for the part before 0. A window may span several passes. The Session
adds `clickTimes` events when the Click_Track is on or the Transport position is
below 0 (Count_In), and the Count_In clicks are always included. `quantize` does
not clamp; `quantizeInLoop` does. When the loop length is a multiple of the step
(always true, because `loopLengthMs / step = bars * 16`), `quantizeInLoop`
at the last grid point returns `loopLengthMs - LOOP_EPS_MS`, so a late note stays
in the Loop instead of wrapping to its start.

### Loop store (`src/lib/loop-store.ts`)

```typescript
export const LOOP_KEY = 'omuziki.loop.v1';
export interface LoopSet { bpm: number; bars: 1 | 2 | 4; quantize: Division; click: boolean; layers: Layer[] }
export const DEFAULT_LOOP_SET: LoopSet;                 // 100, 1, 'off', true, []
export function parseLoopSet(raw: unknown): LoopSet;    // never throws; field by field; invalid layer dropped; at most 8 layers
export function serialiseLoopSet(s: LoopSet): string;   // JSON
export function loadLoopSet(storage?: Storage): LoopSet;
export function saveLoopSet(s: LoopSet, storage?: Storage): void; // try/catch, swallows errors
```

`parseLoopSet` validates each layer with `buildLayer`-style rules: `id` a
non-negative integer, `muted` a boolean, `events` an array of at most 500
valid Note_Events (string `targetId` of at most 64 characters, `type` of `down` or
`up`, finite `t` in `[0, loopLength)`), and runs `normaliseEvents` on them. Layer
ids are unique; a duplicate id drops the later layer. No other field is read.

### Lookahead_Scheduler (`src/lib/audio/scheduler.ts`)

```typescript
export const TICK_MS = 25;
export const LOOKAHEAD_MS = 100;
export const START_DELAY_S = 0.05;
export interface SchedulerDeps {
  nowSec(): number;                                          // ctx.currentTime
  setTimer(fn: () => void, ms: number): unknown;             // setTimeout
  clearTimer(handle: unknown): void;
  fire(ev: ScheduledEvent, whenSec: number): void;           // to the Replay_Sink
  onEnd?(): void;                                            // called once when a finite source runs out
}
export interface SchedulerSource {
  window(fromMs: number, toMs: number): ScheduledEvent[];    // events with atMs in [fromMs, toMs)
  endMs: number | null;                                      // null for the Loop (never ends)
}
export interface Scheduler {
  start(posMs: number, source: SchedulerSource): void;       // anchor = nowSec() + START_DELAY_S
  pause(): number;                                           // stops the timer; returns the position in ms
  stop(): void;
  positionMs(): number;
  readonly running: boolean;
}
export function createScheduler(deps: SchedulerDeps): Scheduler;
```

`start(p0, source)` sets `anchorSec = nowSec() + START_DELAY_S` and `cursorMs = p0`.
Each tick computes `nowPos = p0 + (nowSec() - anchorSec) * 1000` and the window
`[cursorMs, max(cursorMs, nowPos + LOOKAHEAD_MS))`, calls
`fire(ev, anchorSec + (ev.atMs - p0) / 1000)` for each event of
`source.window(...)`, sets `cursorMs` to the end of the window, and sets the next
timer for `TICK_MS`. When `endMs` is set and `cursorMs >= endMs` and the clock
position has passed `endMs`, the scheduler stops and calls `onEnd`. A timer that
runs late widens the window, so no event is skipped. `positionMs()` returns
`p0 + max(0, nowSec() - anchorSec) * 1000`. The Session reads the Transport
state from this module's position, not the reverse.

### Replay sink (`src/lib/audio/replay-sink.ts`)

```typescript
export interface ReplaySinkDeps {
  engine: Pick<Engine, 'playTarget' | 'releaseTarget' | 'playClick' | 'cancelScheduled'>;
  nowSec(): number;
  setLit(targetId: string, on: boolean): void;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
}
export interface ReplaySink {
  fire(ev: ScheduledEvent, whenSec: number): void;   // down: playTarget(id, undefined, when), held.add; up: releaseTarget(id, when), held.delete
                                                    // click: playClick(accent, when); visual timers for down and up
  releaseAll(): void;                               // releaseTarget for every held id, setLit(id, false), clear timers, cancelScheduled()
  releaseTargets(ids: readonly string[]): void;     // same for the listed ids only (mute and delete of a Layer)
  readonly heldIds: ReadonlySet<string>;
}
export function createReplaySink(deps: ReplaySinkDeps): ReplaySink;
```

The visual timer fires after `max(0, (whenSec - nowSec()) * 1000)` ms and calls
`setLit(id, true)` for a `down` and `setLit(id, false)` for an `up`. The light
therefore follows the sound within one timer turn, and a held note stays lit
from `down` to `up`.

### Engine changes (`src/lib/audio/engine.ts`, `voice-pool.ts`, `synth/*.ts`)

```typescript
playTarget(id: string, pos?: HitPosition, when?: number): Voice | null;  // `when` in AudioContext seconds
releaseTarget(id: string, when?: number): void;
playClick(accent: boolean, when?: number): void;   // 20 ms sine blip, 1500 Hz accent / 1000 Hz, to clickGain -> ctx.destination
cancelScheduled(): void;                           // clears the deferred hit-log timers
```

- Each synth factory takes a trailing `when?: number`; `const t = when ?? ctx.currentTime`, used for every `setValueAtTime`, `start`, and ramp. `startedAt: t`. The voice `stop(releaseMs?, at?)` uses `at ?? ctx.currentTime` as `now`, and an `osc.stop` that throws because the oscillator has not started is already inside the existing `try/catch`.
- `VoicePool.release(voice, releaseMs?, at?)` passes `at` to `voice.stop`.
- `playTarget` with `when` greater than `ctx.currentTime + 0.001` calls `recordHit` through a timer of `(when - ctx.currentTime) * 1000` ms (kept in a set, cleared by `cancelScheduled`); otherwise it calls it at once, as today.
- `msSinceLastHit(now)` returns `Math.max(0, ...)`, so a hit logged at its start time never gives a negative value.
- `clickGain` is created once, gain 0.5, connected to `ctx.destination` and not to `masterGain`.

### Session controller (`src/lib/session.ts`)

```typescript
export interface SessionDeps {
  engine: Engine;                                    // ctx, masterGain, playTarget, ...
  createRecorder: typeof createRecorder;             // injected for tests
  setLit(targetId: string, on: boolean): void;       // replayLit
  getActive(): PickerId[];
  setActive(ids: PickerId[]): void;                  // used for auto-activate and restore; does not touch the limit message
  pickerOf(targetId: string): PickerId | undefined;
  storage?: Storage;
  setTimer?: typeof setTimeout; clearTimer?: typeof clearTimeout;
}
export interface SessionState {
  source: 'take' | 'loop';
  mode: TransportMode;
  positionMs: number;
  positionLabel: string;                             // "0:07 / 0:12" or "Bar 2, Beat 3" or "Count-in 3"
  takes: { id: number; durationMs: number; eventCount: number }[];
  currentTakeId: number | null;
  loop: { bpm: number; bars: 1 | 2 | 4; quantize: Division; click: boolean;
          layers: { id: number; muted: boolean; eventCount: number }[];
          phase: 'off' | 'countIn' | 'recording'; exporting: boolean; exportRepeats: number; locked: boolean };
  notice: '' | 'take.full' | 'take.undisplayed' | 'loop.limit';
}
export interface Session {
  readonly state: SessionState;
  subscribe(cb: (s: SessionState) => void): () => void;     // also called every UI_TICK_MS = 250 while running
  noteDown(targetId: string): void;                         // App.onPlay and the key router call these for every user press
  noteUp(targetId: string): void;
  setSource(s: 'take' | 'loop'): void;
  record(): void;  play(): void;  pause(): void;  toggle(): void;  stop(): Promise<void>;
  selectTake(id: number): void;
  shareTake(): Promise<void>;  downloadTake(): void;
  setBpm(x: number): void;  setBars(x: number): void;  setQuantize(d: Division): void;  setClick(on: boolean): void;
  recordLayer(): void;  toggleMute(id: number): void;  deleteLayer(id: number): void;  clearLayers(): void;
  exportMix(repeats?: number): Promise<void>;
  userChangedActive(): void;                                // App.toggle calls it: drops the saved Active_Set
  dispose(): void;
}
export function createSession(deps: SessionDeps): Session;
```

The Session owns one `Recorder`, one `Scheduler`, one `ReplaySink`, the Takes (with
their Blobs, `Map<number, Blob>`), the Layers, and the `TransportState`. Every
timestamp is `engine.ctx.currentTime * 1000`.

Flows:

1. **Record a Take** (`record()` with source `take`): `transport(record)`, `recorder.start()`, `beginDraft(nowMs)`; `noteDown` and `noteUp` call `recordEvent` while recording; when `isDraftFull` is true the Session calls `stop()` and sets `notice: 'take.full'`. `stop()` while recording: `recorder.stop()` gives the Blob, `finishDraft` gives the Take, `addTake` keeps five, `transport(stop)`; a Blob that cannot be stored (recorder error) still keeps the Take with no Blob and disables Share and Download.
2. **Play a Take**: from idle, `planActivation(getActive(), neededPickers(events, pickerOf))`; when not unchanged, remember `restoreSet = getActive()` and call `setActive(plan.active)`, set `notice: 'take.undisplayed'` when `undisplayed` is not empty. `transport(play)`, `scheduler.start(posMs, source)` where `source.window = (a, b) => eventsBetween(events, a, b)` mapped to `{atMs: e.t, kind: e.type, targetId}` and `endMs = durationMs`. `onEnd` runs the same code as `stop()`. `pause()`: `transport(pause)`, `scheduler.pause()`, `sink.releaseAll()`. Play from paused: `scheduler.start(posMs, source)`; no Active_Set change. `stop()`: `scheduler.stop()`, `sink.releaseAll()`, `transport(stop)`, `setActive(restoreSet)` when `restoreSet` is set, then clear it. `userChangedActive()` clears `restoreSet` and the notice.
3. **Loop playback** (source `loop`): same, with `source.window = (a, b) => scheduleWindow(layers, L, 0, a, b)` merged with `clickTimes` when the Click_Track is on or `a < 0`, and `endMs = null`. `setBpm` and `setBars` do nothing when `layers.length > 0` or a recording or export is running.
4. **Record a Layer** (`recordLayer()`): `layers.length >= 8` gives `notice: 'loop.limit'` and nothing else. Otherwise `transport(record, fromMs = -barMs)`, `scheduler.start(-barMs, loopSource)`, phase `countIn`. A timer at position 0 sets phase `recording` and starts the raw event list; `noteDown` and `noteUp` append `{t: positionAt - latencyOffsetMs, ...}`. At position `L` the Session calls `buildLayer`, `addLayer`, sets the transport to `recordEnd`, phase `off`, saves the Loop_Set, and keeps playing (the scheduler is not restarted). `stop()` before that discards the raw list.
5. **Mute and delete**: update the Layers, save, and call `sink.releaseTargets(ids of that Layer's Targets)`.
6. **Export**: requires at least one unmuted Layer; sets `exporting`, `scheduler.start(0, loopSource without clicks)`, `recorder.start()`, and after `exportDurationMs(bpm, bars, repeats)` ms of clock time stops the scheduler, releases all, `recorder.stop()`, then `shareOrDownload(blob, 'omubala-loop')`. `stop()` during export discards the Blob.
7. **Leaving Play mode**: App calls `stop()`.

The Loop_Set is saved after every change of tempo, bars, quantize, click, or Layers.

### Interface (Requirements 24, 25)

- `RecordBar.svelte` (amended): props `session` snapshot and the session methods (`onRecord`, `onToggle`, `onStop`), `positionLabel`, `reducedMotion`, `compact`. A row of Record, Play or Pause, Stop, and More (`aria-expanded`, `aria-controls`), each at least 44 by 44 px; a text position (`role="timer"`) and one-line status; a progress bar only when `!reducedMotion`. More toggles an overlay (`position: absolute; bottom: 100%`, `max-height: 60dvh; overflow: auto`) that holds `TakePanel` and `LoopPanel` as two tabs with `role="tablist"`; Escape closes it. In the wide layout the overlay is a normal inline panel under the bar.
- `TakePanel.svelte`: a labelled `select` of the kept Takes ("Take 2, 0:12"), Share, Download (disabled when the current Take has no Blob), the undisplayed-instrument note.
- `LoopPanel.svelte`: tempo `input type="number"` (min 60, max 180, step 1; `change` calls `setBpm`) with minus and plus buttons, a bars `select`, Click and Quantize controls, Record layer, a list of Layers (name "Layer n", event count, Mute with `aria-pressed`, Delete), Clear all, Export repeats `select` with Export, a polite live region, and the text position or Count_In. Tempo and bars are `disabled` while `locked`, with the "Clear all to change" note.
- `data/i18n.json`: keys `transport.record`, `transport.play`, `transport.pause`, `transport.stop`, `transport.more`, `transport.position`, `take.select`, `take.share`, `take.download`, `take.none`, `take.full`, `take.undisplayed`, `loop.title`, `loop.tempo`, `loop.bars`, `loop.click`, `loop.quantize`, `loop.quantize.off`, `loop.quantize.16`, `loop.recordLayer`, `loop.countIn`, `loop.layer`, `loop.mute`, `loop.unmute`, `loop.delete`, `loop.clear`, `loop.export`, `loop.repeats`, `loop.limit`, `loop.locked`, `loop.exporting`, `loop.layerAdded`, `loop.recordingLayer`, `source.take`, `source.loop`; Luganda values marked TBC.
- `App.svelte`: creates the Session once the engine exists; passes `litAll` to the Stage and the Fallback_View, where `litAll[id] = lit[id] || replayLit[id]`; `onPlay` and `onRelease` and the key router `down` and `up` also call `session.noteDown` and `session.noteUp` (not Learn presses); calls `session.stop()` when `mode !== 'play'`; calls `session.userChangedActive()` in `toggle`; handles Space through `spaceToggles` in the window `keydown` handler.

### New and changed modules (Iteration 5)

| File | Purpose | Tested by |
|---|---|---|
| `src/lib/take.ts` | Take model, draft, `eventsBetween`, `normaliseEvents`, `planActivation` | Properties 60 to 63; unit tests |
| `src/lib/transport.ts` | `transport` reducer, `positionAt`, `spaceToggles`, `formatTakePosition` | Properties 64, 65; unit tests |
| `src/lib/looper.ts` | tempo and length maths, `quantize`, `buildLayer`, `scheduleWindow`, `clickTimes`, layer operations | Properties 66 to 72; unit tests |
| `src/lib/loop-store.ts` | Loop_Set parse, serialise, load, save | Properties 75, 76 |
| `src/lib/audio/scheduler.ts` | Lookahead_Scheduler | Property 73 |
| `src/lib/audio/replay-sink.ts` | Replay_Sink | Property 74 |
| `src/lib/audio/engine.ts`, `voice-pool.ts`, `synth/*.ts` (amended) | `when` and `at` parameters, `playClick`, `cancelScheduled` | example tests with a fake `AudioContext` |
| `src/lib/session.ts` | joins the above | example tests with fakes |
| `RecordBar.svelte`, `TakePanel.svelte`, `LoopPanel.svelte`, `App.svelte`, `data/i18n.json` | controls and wiring | example tests, a11y script |

`src/lib/recorder.ts` is unchanged (Requirement 5 is met through the Session). No
new dependency is added, and no module calls the network.

## Iteration 6: more instruments, arrange for dancers, dance, attire, sound (Requirements 26 to 32)

Written after the code, to keep the spec in step with what was built. Decisions:

| Decision | Choice | Why |
|---|---|---|
| New instruments | `ensaasi` (zone `shaker`, `freqHz` is a noise-band centre) and `endingidi` (zone `finger`, held like flute holes) added to `PICKER_IDS`, tunings, builders, icons and engine | One code path per kind of voice; picker, keys, lessons and tests reuse it |
| Sound source | All synthesised: `synth/shaker.ts` (seed grains plus rustle, `shakePlan`), `synth/bowed.ts` (`bowPlan`, `glideTimeSec`), `synth/xylophone.ts` (`xyloDecaySec`), `synth/singers.ts` (`chorusPlan`) | No recorded audio, no licences; plans are pure and property tested |
| Arrange control | In Settings under "Layout"; Stage keeps only a Done button and banner | Matches the other settings; avoids a stray button on the Stage |
| Arrange for dancers | `DancersHandle` gains `positions`, `moveTo`, `setOverrides`; `Layout.dancers` stores `sex-rank` keys, clamped by `DANCER_LIMIT`; separation by `DANCER_SEPARATION` | One layout object, one save path |
| Camera | `refit` widens the box with dancer positions and `DANCER_FRAME_HEIGHT`; `onRefit` repositions key labels | Dancers visible on every aspect ratio; labels no longer drift |
| Lessons | Metadata (`title`, `bpm`, `note`) in lesson JSON; `onLesson` makes App build a lesson-only keymap; Learn renders the Stage or Fallback_View | Real instrument, correct keys only |
| Dance | `dance-motion.ts` (state smoothing, pose, limits, cloth step, jiggle), `dance-walk.ts` (dance, walk, pause, turn), `cloth-sway.ts` (springs and vertex sway); `dancers.ts` applies bone rotations in character space (`parent^-1 * R * parent`) on top of the idle clip | Pure maths tested without three.js |
| Outfits | `garments.ts` spec gains `fabric`, `swing`, `folds`, `fringe`, `pelt`, `tail`, `trim`; `foldedLathe` builds pleats; `removeLegTriangles` cuts leg skin above 17% of the body height | Layered look without model files |
| Picker | Inactive entries `filter: grayscale(1)`; limit message is a toast with `role="alert"` and a 3.5 s timer in App | Matches the glow UI |
| Name | Display name Omubala Studio; storage keys, spec folder and property tags keep `omuziki` | Saved layouts and settings keep working |

New properties: 77 joint limits, 78 steady torso and head, 79 smoothing never jumps, 80 walking bounds, 81 pauses happen and end, 82 cloth follow-through bounded, 83 shake plan, 84 spring and sway bounds, 85 chorus plan, 86 turning always ends, 87 bow plan. Other new tests: engine voices for shaker and endingidi, leg cut, fold depth, lesson-only keys, dancer layout round trip.

Known limits: folds come from waves, not a cloth simulation, so cloth does not collide with the body; hip drop is 3 to 9% of leg length (the 10 to 15% in the brief cannot hold with knees at 15 to 25 degrees and planted feet); amounts everywhere are TBC.
## Data Models

`data/tunings.json` (Requirement 2.2, 2.5):

```json
{
  "entries": [
    { "instrumentId": "drum-low", "name": "TBC", "status": "TBC" },
    { "instrumentId": "drum-mid", "name": "TBC", "status": "TBC" },
    { "instrumentId": "drum-high", "name": "TBC", "status": "TBC" },
    { "instrumentId": "drum-engalabi", "name": "TBC", "status": "TBC" },
    { "instrumentId": "xylophone", "name": "TBC", "status": "TBC",
      "keys": [{ "freqHz": 261.6, "name": "TBC" }] },
    { "instrumentId": "flute", "name": "TBC", "status": "TBC" },
    { "instrumentId": "adungu", "name": "TBC", "status": "TBC",
      "keys": [{ "freqHz": 196.0, "name": "TBC" }] },
    { "instrumentId": "akogo", "name": "TBC", "status": "TBC",
      "keys": [{ "freqHz": 261.6, "name": "TBC" }] },
    { "instrumentId": "enkwanzi", "name": "TBC", "status": "TBC",
      "keys": [{ "freqHz": 392.0, "name": "TBC" }] }
  ]
}
```

The sample xylophone entry above is a placeholder with one key and would
be rejected by the key-count check; the shipped file must contain 8..49
xylophone keys (Requirement 2.7).

`data/lessons/*.json` (Requirement 4.1, 4.2): six files, one each for
drum, xylophone, flute, adungu, akogo, and enkwanzi, each with
`"status": "TBC"` until confirmed.

About screen (Requirement 8.1, 8.5): lists TBC items from
`tbcInstrumentIds` and the Future_Instruments from `FUTURE_INSTRUMENTS`,
labelled as future work.

`data/drums.json` (Requirement 10.1, 10.5, 10.7): four entries
(`drum-low`, `drum-mid`, `drum-high`, `drum-engalabi`) in the
`DrumParams` shape above, every entry `"status": "TBC"`. The docs list
the two Wikipedia sources and the Membrane_Ratios caveat (Requirement
10.8).

## Error Handling

- Malformed lesson JSON → `parseLesson` returns `{ ok: false, file, reason
  }`; the UI renders an inline error naming `file` and continues loading
  other lessons (Requirement 4.6).
- Xylophone key count outside 8..49 → `loadTargets` never throws; it omits
  the xylophone Targets and adds `{ instrumentId: 'xylophone', keyCount,
  reason }` to `errors`. The other five instruments stay playable, the
  xylophone is disabled in the Instrument_Picker with `reason` shown, no
  substitute tuning is applied, and the build/data check logs it
  (Requirements 2.7, 2.14).
- WebGL unavailable or low device tier → `chooseViewMode` returns
  `'fallback'`; no exception path needed since this is a planned branch.
- Oversized build → `checkBudget` fails the CI/build step before deploy,
  not a runtime error.
- Unsupported file sharing → `pickShareAction` returns `'download'`; the
  Recorder UI never calls the Web Share API in that branch.
- Invalid `Synthesis_Parameters` entry (no partials, or a partial with a
  non-positive `ratio`/`decaySec`) → `validateDrumParams` never throws; it
  returns `{ ok: false, drumId, reason }`. `loadDrumParams` drops that drum
  from the playable set and surfaces `reason` through the drums picker note,
  the same pattern as the xylophone rejection path (Requirement 10.9).
- Fourth instrument selected for the Active_Set → `toggleActive` returns the
  set unchanged with `messageKey: 'picker.limit'`; no exception, no partial
  state change (Requirement 12.2).
- WebGL context lost, or `createStage` throws during creation → the Stage
  reports failure to `App.svelte`, which falls back to the Fallback_View for
  the session, the same branch used for `!webglAvailable` (Requirement 14.7).
- `assignHandKeys` given more Targets than available keys → surplus Targets
  simply receive no entry in the returned map; `applyKeys` leaves `key`/`hand`
  undefined on them, never throws (Requirement 11.7).
- Dancer assets fail to download, decode, or bind (network error while offline
  and not yet cached, corrupt file, missing clip name, joint mismatch) →
  `loadDancerAssets` rejects, `Stage3D.svelte` calls `onDancerFail`, `App.svelte`
  mounts the Silhouette_Dancer for the session, the instruments stay playable,
  and the failure is not retried until the next page load (Requirements 15.16,
  16.9). A failed dancer load never triggers the Fallback_View for the
  instruments.
- A required bone for a Dancer_Garment is not found by name pattern (Req 15.13)
  → `buildGarment` throws, `createDancers` does not show that dancer (an
  unclothed character is never displayed), `onDancerFail` fires once, the
  instruments stay playable, and `App.svelte` mounts the Silhouette_Dancer as
  for any dancer load failure.
- Stored settings missing, not JSON, or holding a value outside the allowed set
  → `parseSettings` returns defaults for each bad field and keeps the valid
  ones; `localStorage` throwing (private browsing) → defaults, nothing saved,
  no error shown (Requirement 15.5).
- Asset script failures (no matching clip for a role, joint mismatch, total
  over 3 MB, missing licence file, invalid `data/dancers.json`) → non-zero exit
  with the file, role, or joint named; no partial output is left behind because
  files are written only after every check passes (Requirements 16.5, 16.6,
  16.13).
- Stored `layout` missing, not JSON, or partly outside the allowed ranges →
  `parseLayout` returns defaults for each bad field, clamps positions into the
  Arrange_Area, keeps the valid fields, and never throws; storage that throws
  behaves as in `loadSettings` (Requirement 22.14).
- A drag, key move, or rotation that `settle` cannot satisfy (returns `null`) →
  the previous placements stay, nothing is committed, no error is shown
  (Requirement 22.12).
- `layoutSlots` given a non-finite or non-positive `aspect` → uses
  `DEFAULT_ASPECT`; a `count` outside 1..3 is clamped.
- `watchCompact` without `matchMedia` → reports `false` (wide layout) once and
  returns a no-op unsubscribe.
- `recordEvent` given an `up` for a Target that is not open, or any event once
  the draft is full → returns the draft unchanged; never throws (Requirements
  23.3, 23.5). A Take that reaches `MAX_TAKE_MS` or `MAX_TAKE_EVENTS` ends the
  recording with `notice: 'take.full'`.
- `recorder.stop()` rejects or `MediaRecorder` is unavailable while a Take records
  → the Take keeps its Note_Events with no Blob, Share and Download are disabled
  for it, and Play still works.
- `normaliseEvents` and `buildLayer` never throw; they drop invalid events
  (negative `t`, `t` at or past the loop end, an `up` with no `down`).
- `scheduler` timer running late (tab in the background) → the window widens, so
  no event is skipped; events whose time has already passed by more than the
  lookahead are still fired with `whenSec` in the past, which the Web Audio API
  plays at once. If the AudioContext is suspended, `currentTime` stops and the
  Transport stops with it.
- `engine.playTarget` for an unknown or unplayable Target in a replayed event →
  returns `null` and plays nothing; the Replay_Sink does not add it to the held
  set when `playTarget` returns `null`.
- `parseLoopSet` and `loadLoopSet` given missing, unreadable, or partly invalid
  data → defaults per field, valid fields kept, never throws; `saveLoopSet` with
  throwing storage → swallowed (Requirement 25.18).
- `recordLayer` with 8 Layers → no recording, `notice: 'loop.limit'`.
  `setBpm` or `setBars` with Layers present, or during a recording or export →
  ignored (the controls are disabled as well).
- Export stopped before its end → the captured Blob is dropped, nothing is shared.
  `shareOrDownload` rejection with `AbortError` → silent, as in the RecordBar.
- An adungu string whose `userData.vibrate` throws → the Stage drops that
  vibration and keeps rendering; the string stays playable.
- `fitCameraToBox` given a non-finite or non-positive `aspect` → treats it as 1;
  given an empty or inverted box → returns the frame for a unit box at the
  origin. It never throws.
- Devpost MCP unavailable when the hook fires → the file is unchanged and the
  failure is reported in chat (Requirement 18.6).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across
all valid executions of a system. The properties below are written for
fast-check (TypeScript) with a minimum of 100 runs each.*

### Property 1: Tap produces a matching voice

For any `Target` in the loaded catalog, triggering the Sound_Engine with
that target's id SHALL add exactly one active voice whose `id` equals the
target's id.

**Validates: Requirements 1.2**

### Property 2: Simultaneous touches each get a voice

For any set of distinct Target ids of size `n` (`1 ≤ n ≤ MAX_VOICES`),
triggering all of them in the same tick SHALL result in exactly `n` active
voices, one per touched Target id.

**Validates: Requirements 1.3**

### Property 3: Fallback and 3D Stage share the same Targets

For any `TuningEntry[]`, the Target id set rendered by the 3D Stage SHALL
equal the Target id set rendered by the Fallback_View, and both SHALL equal
the ids in `loadTargets(tuning).targets`.

**Validates: Requirements 1.5**

### Property 4: Device tier determines view mode

For any device info with `tier = classifyTier(info)`, `chooseViewMode`
SHALL return `'fallback'` whenever `tier === 'low'` or `!hasWebGL2`, and
SHALL return `'stage3d'` otherwise.

**Validates: Requirements 1.6**

### Property 5: Pitched instruments reflect Tuning_Data

For any pitched instrument (xylophone, adungu, akogo, enkwanzi) and any
valid `TuningEntry` for it with `n` keys (xylophone `8 ≤ n ≤ 49`),
`loadTargets(...).targets` SHALL contain exactly `n` Targets for that
instrument, and each Target's `freqHz` SHALL equal the corresponding
Tuning_Data key frequency in the same order.

**Validates: Requirements 2.2, 2.6, 2.8, 2.9, 2.10**

### Property 6: TBC badge set matches TBC status

For any `TuningEntry[]`, `tbcInstrumentIds` SHALL return exactly the set of
`instrumentId`s whose `status` is `"TBC"` — no more, no fewer.

**Validates: Requirements 2.5, 8.1**

### Property 7: Held notes stay open while held

For any held-pipe instrument (flute, enkwanzi) and any hold duration
`d ≥ 0`, a voice opened by `trigger` and only released after `d` elapsed
SHALL report as active (not stopped) at every sampled time strictly
before `d`, and SHALL only transition to stopped at or after the release
call.

**Validates: Requirements 2.4, 2.11**

### Property 8: Centre and edge produce different mode weightings (amended)

For any valid `DrumParams`, `modeGains(params, 'centre')` and
`modeGains(params, 'edge')` SHALL differ in at least one index, and for
every drum the centre weighting SHALL favour the lowest mode at least as
much as the edge weighting does — formally, `centreGains[0] / sum(centreGains)
≥ edgeGains[0] / sum(edgeGains)` — reflecting the low-mode-centre,
high-mode-edge design rule.

**Validates: Requirements 3.3, 10.2, 10.3**

### Property 9: Voice pool never exceeds the max, and evicts the oldest

For any sequence of trigger events longer than `MAX_VOICES`, after each
trigger the number of active voices SHALL be `≤ MAX_VOICES`, and whenever
an eviction occurs the evicted voice SHALL be the one with the smallest
`startedAt` among voices active immediately before that trigger.

**Validates: Requirements 3.4**

### Property 10: Audio state follows the most recent event

For any starting state and any event sequence of `'gesture' | 'suspend'`,
`nextAudioState` SHALL map `'gesture'` to `'running'` (resuming a suspended
context, keeping a running one running) and `'suspend'` to `'suspended'`. The
final state SHALL follow the last event, or equal the start state when there
are no events.

**Validates: Requirements 3.5**

### Property 11: Lesson parsing round-trips well-formed input

For any well-formed generated lesson object (non-empty `events` array of
valid `{atMs, targetId}` pairs), `parseLesson(file, json)` SHALL return
`{ ok: true, lesson }` where `lesson.events` equals the input `events`
array.

**Validates: Requirements 4.1**

### Property 12: Malformed lesson files are reported, never thrown

For any generated malformed input (missing `events`, non-array `events`,
or an event missing `atMs`/`targetId`), `parseLesson(file, json)` SHALL
return `{ ok: false, file, reason }` with a non-empty `reason`, and SHALL
NOT throw.

**Validates: Requirements 4.6**

### Property 13: Hit classification is a monotonic function of timing error

For any two deltas `|Δt1| ≤ |Δt2|`, `classifyHit` SHALL never grade `Δt1`
worse than `Δt2` (ordering `perfect` > `good` > `miss`), and SHALL return
`'perfect'` iff `|Δt| ≤ PERFECT_MS`, `'good'` iff `PERFECT_MS < |Δt| ≤
GOOD_MS`, and `'miss'` iff `|Δt| > GOOD_MS`.

**Validates: Requirements 4.4**

### Property 14: Score summary totals equal the number of graded hits

For any array of `HitGrade` values, `summarize` SHALL return counts for
`perfect`, `good`, and `miss` that sum to `total`, and `total` SHALL equal
the input array's length.

**Validates: Requirements 4.5**

### Property 15: Share action decision is total and matches capability

For any boolean `supportsShareFiles`, `pickShareAction` SHALL return
`'share'` when `supportsShareFiles` is `true` and `'download'` when it is
`false`.

**Validates: Requirements 5.3, 5.4**

### Property 16: Budget check fails exactly on an exceeded limit

For any list of `(bundleName, bytes)` pairs and a limits map, `checkBudget`
SHALL return `ok: false` naming a bundle whose `bytes` exceeds its
configured limit if and only if at least one such bundle exists, and SHALL
return `ok: true` otherwise.

**Validates: Requirements 6.3**

### Property 17: Every dictionary key resolves to a non-empty string

For any key present in the English dictionary and any supported `Locale`,
`t(dict, locale, key)` SHALL return a non-empty string (falling back to
English when the locale-specific entry is absent).

**Validates: Requirements 7.1**

### Property 18: Every Target has a non-empty accessible label

For any `TuningEntry[]`, every `Target` in `loadTargets(...).targets`
(whichever Core_Instruments are valid) SHALL have a non-empty `label`.

**Validates: Requirements 7.2**

### Property 19: Keymap covers every keyed Target with no collisions (amended)

For any `Target[]` produced by `applyKeys`, `buildKeymap` SHALL produce a
map containing exactly one entry per Target whose `key` is defined, each
key mapping to its Target's id, with no two Targets mapped to the same
key, and SHALL contain no entry for a Target whose `key` is undefined.

**Validates: Requirements 7.3, 11.7**

### Property 20: Xylophone key count is validated against 8..49

For any xylophone `TuningEntry` with key count `k` (generator includes the
boundaries 0, 7, 8, 49, 50 and arbitrary integers), `loadTargets` SHALL
NOT throw; if `8 ≤ k ≤ 49` it SHALL return no xylophone entry in `errors`,
otherwise `errors` SHALL contain exactly one entry whose `instrumentId`
equals `'xylophone'`, whose `keyCount` equals `k`, and whose `reason`
contains both the instrument identifier and `k`.

**Validates: Requirements 2.7**

### Property 21: Future instruments never become Targets

For any `TuningEntry[]`, no `Target` in `loadTargets(...).targets` SHALL
have an `instrumentId` that belongs to a Future_Instrument, and
`FUTURE_INSTRUMENTS` SHALL contain exactly the six Future_Instrument
names (endongo, endingidi, ennanga, sekitulege, ensaasi/endege,
agwara/amakondeere).

**Validates: Requirements 8.5**

### Property 22: Invalid xylophone leaves other instruments playable

For any `TuningEntry[]` whose xylophone key count is outside 8..49 and
whose other entries are valid, `loadTargets(...).targets` SHALL contain no
Target with `instrumentId` `'xylophone'`, SHALL contain exactly the
Targets that `loadTargets` produces for the same entries with the
xylophone entry removed (the other five instruments), and SHALL contain
no Target derived from any substitute xylophone tuning.

**Validates: Requirements 2.14**

### Property 23: Reduced motion yields the static presentation

For any boolean `reducedMotion`, `presentationFor(true)` SHALL return
`mode: 'static'`, `animation: false`, `glowPulse: false`, and `feedback:
'colour-change'`, and `presentationFor(false)` SHALL return a config with
`mode: 'animated'`.

**Validates: Requirements 7.4, 7.6, 7.7**

### Property 24: Four drums, each with a centre and an edge zone

For any `TuningEntry[]`, `loadTargets(...).targets` SHALL contain exactly
four distinct drum `instrumentId`s (the three engoma and `drum-engalabi`),
and each SHALL have exactly one Target with `zone === 'centre'` and exactly
one with `zone === 'edge'`.

**Validates: Requirements 2.1**

### Property 25: Invalid Synthesis_Parameters entries are rejected, never thrown

For any generated drum params object, well-formed or deliberately
malformed (no `partials`, or a partial with a non-positive `ratio` or
`decaySec`, or a non-finite `amp`, `fundamentalHz`, or `zoneSlope` value),
`validateDrumParams` SHALL NOT throw, SHALL return `{ ok: true, params }`
when every field is valid, and SHALL return `{ ok: false, drumId, reason }`
naming the drum identifier whenever any field is invalid.

**Validates: Requirements 10.9**

### Property 26: Rattle grain offsets stay within the spread window

For any `grains ≥ 0` and `spreadSec > 0`, the generated rattle grain
offsets SHALL number exactly `grains`, and each offset SHALL lie in
`[0, spreadSec]`.

**Validates: Requirements 10.4**

### Property 27: Hand key assignment covers each group with no key reused

For any list of per-instrument Target id lists (`1` to `3` groups) and any
`activeSetSize` in `1..3`, `assignHandKeys` SHALL assign every Target a
`hand` of `'left'` or `'right'` together with a key, except Targets beyond
the available Hand_Zone slots in their group, which SHALL receive no
entry; no two Targets across all groups SHALL be assigned the same key;
and every assigned key SHALL belong to the row block reserved for that
Target's Keyboard_Zone.

**Validates: Requirements 11.1, 11.2, 11.7, 12.4**

### Property 28: Active_Set size stays within 1 and 3

For any starting `PickerId[]` of size `1..3` and any sequence of
`toggleActive` calls, the resulting set SHALL always have length in
`1..3`; attempting to add a fourth distinct id to a full set of 3 SHALL
leave the set unchanged and SHALL report `messageKey: 'picker.limit'`.

**Validates: Requirements 12.1, 12.2**

### Property 29: Groove window excludes hits older than 4 seconds

For any hit log and any `now`, `analyzeGroove(hits, now)` SHALL compute
`bpm`, `energy`, and `isDrumGroove` using only hits with
`now - 4000 < t ≤ now`; adding a hit at `t ≤ now - 4000` or `t > now` to
the log SHALL NOT change the result, and `energy` SHALL always lie in
`[0, 1]`.

**Validates: Requirements 13.1**

### Property 30: Dance speed and amplitude follow tempo and energy

For any phase, fixed `dtMs > 0`, and `bpm1 < bpm2` (both within
`[BPM_MIN, BPM_MAX]`), `advancePhase(phase, bpm2, dtMs)` SHALL advance the
phase by at least as much as `advancePhase(phase, bpm1, dtMs)`; and for any
fixed phase and `energy1 < energy2` (both in `[0, 1]`), every joint angle
magnitude in `dancerPose(phase, energy2)` SHALL be greater than or equal to
the corresponding magnitude in `dancerPose(phase, energy1)`.

**Validates: Requirements 13.2**

### Property 31: Ghost_Dancer fades out within 2 seconds of the last hit

For any `msSinceHit ≥ 0`, `dancerAlpha(msSinceHit)` SHALL equal `1` when
`msSinceHit ≤ FADE_START_MS`, SHALL be non-increasing and lie in `(0, 1)`
when `FADE_START_MS < msSinceHit < FADE_START_MS + FADE_MS`, and SHALL
equal `0` when `msSinceHit ≥ FADE_START_MS + FADE_MS`.

**Validates: Requirements 13.3**

### Property 32: Singer response never overlaps drum hits and stays in the gap

For any `Groove` with `isDrumGroove: true, idle: false` and any `lastHitT`,
`scheduleResponse` SHALL return a plan whose interval
`[startT, startT + durMs]` lies strictly within `(lastHitT, lastHitT +
60000 / bpm)` — after the hit and before the next predicted beat — so it
never coincides with `lastHitT` itself; and for any `Groove` with
`isDrumGroove: false` or `idle: true`, `scheduleResponse` SHALL return
`null`.

**Validates: Requirements 13.5**

### Property 33: A capped voice pool never exceeds its own max

For any `max ≥ 1` and any sequence of trigger events longer than `max`,
a `VoicePool` constructed with that `max` SHALL have at most `max` active
voices after each trigger, regardless of whether `max` is the Singer_Budget
(2) or the main voice limit (16).

**Validates: Requirements 13.8, 3.4, 12.5**

### Property 34: Reduced motion freezes the dancer pose and tracks energy as brightness

For any two phases `phase1 ≠ phase2` and any `energy` in `[0, 1]`,
`dancerFrame({ phase: phase1, energy, msSinceHit, reducedMotion: true })`
and the same call with `phase2` SHALL produce the identical `pose`
(`REST_POSE`), and `brightness` SHALL equal `energy * dancerAlpha(msSinceHit)`
in both calls.

**Validates: Requirements 13.9, 7.7**

### Property 35: Layout slots never overlap (amended twice)

For any `count` in `1..3` and any `aspect` (positive, finite, from 0.2 to 4,
or omitted), `layoutSlots(count, aspect)` SHALL return exactly `count` slots,
every `scale` SHALL equal 1, and for any two distinct slots either the `x`
distance SHALL be at least half the sum of their footprint widths plus
`SLOT_GAP`, or the `z` distance SHALL be at least half the sum of their
footprint depths, so no two slots overlap. For `aspect >= 1` all slots SHALL
share the row rule of Iteration 3; for `aspect < 1` the slots SHALL differ in
`z` by `ROW_PITCH_Z`.

**Validates: Requirements 12.3, 12.6, 17.3, 20.1, 20.3**

### Property 36: Clip choice tracks energy and quietness

For any clip table with at least one `idle` clip and at least one
`step`/`dance` clip, `pickClip` with `groove.idle === true` or
`groove.energy < SWAY_ENERGY` SHALL return an `idle`-role clip, and with
`groove.idle === false` and `groove.energy >= SWAY_ENERGY` SHALL return a
`step`- or `dance`-role clip; and for any two energies
`energy1 < energy2` with no `current` clip and `rank = 0`, the chosen
clip's `intensity` SHALL be at least as close to `energy2` as any other
candidate's, with ties broken towards the lower intensity, so the chosen
intensity is non-decreasing as energy rises across the candidate set.

**Validates: Requirements 15.8, 15.10**

### Property 37: Extra dancers take a different clip when one is available

For any clip table with at least two `step`/`dance` clips and any energy
with `idle: false`, `pickClip(groove, clips, undefined, 0)` and
`pickClip(groove, clips, undefined, 1)` SHALL return different clip names.

**Validates: Requirements 15.7**

### Property 38: Playback rate stays within bounds and follows tempo

For any finite `bpm`, `playbackRate(bpm)` SHALL lie in `[RATE_MIN, RATE_MAX]`
when `bpm > 0`, and SHALL equal `1` when `bpm <= 0`; and for any
`0 < bpm1 < bpm2`, `playbackRate(bpm1) <= playbackRate(bpm2)`.

**Validates: Requirements 15.9**

### Property 39: Settings round-trip and fall back to defaults

For any valid generated `Settings` value, `parseSettings(serialiseSettings(s))`
SHALL equal `s`; and for any string that is not valid JSON, or valid JSON
whose fields are partly or entirely outside the allowed values,
`parseSettings` SHALL NOT throw, SHALL return `DEFAULT_SETTINGS` for every
invalid or missing field, and SHALL keep every field that is present and
valid. *Amended in Iteration 4:* the generated `Settings` include a `layout`
(any in-range `Layout`), the round trip covers it, and a missing `layout`
field takes `DEFAULT_LAYOUT` while every other valid field is kept.

**Validates: Requirements 15.3, 15.5, 22.13, 22.14**

### Property 40: Dancer placement matches the requested count, stays separated, and stays behind the instruments

For any `mode` in `{off, lead, group}`, any `who` in `{both, male, female}`,
and any `area` with `halfWidth > 0`, `placeDancers` SHALL return exactly
`dancerCount(mode, who)` slots; every slot's `z` SHALL be less than
`area.frontZ - BACK_GAP`; every two distinct slots SHALL be at least
`DANCER_SEPARATION` apart; and every slot's `phase` SHALL be distinct from
every other slot's `phase`.

**Validates: Requirements 15.6, 15.7, 14.9**

### Property 41: Camera frame keeps the whole box inside the frustum at the required fill

For any axis-aligned `Box` with positive extent in every axis and any
`aspect > 0`, projecting all 8 corners of the box through
`fitCameraToBox(box, aspect)` with `projectToNdc` SHALL yield NDC
coordinates with `|x| <= 1` and `|y| <= 1` for every corner, and the
corner that attains `frame.limitedBy` SHALL have `|x|` or `|y|`
(matching `limitedBy`) at least `FRAME_FILL`.

**Validates: Requirements 17.1**

### Property 42: Camera frame recomputation is a pure function of its inputs

For any two boxes `box1 ≠ box2` (differing bounds) and any fixed `aspect`,
`fitCameraToBox(box1, aspect)` and `fitCameraToBox(box2, aspect)` SHALL
depend only on their respective box and `aspect` — calling either
function twice with the same arguments SHALL return equal results — and
for any `aspect` that is zero, negative, or non-finite, `fitCameraToBox`
SHALL behave as if `aspect` were `1` without throwing.

**Validates: Requirements 17.2**

### Property 43: Spark count never exceeds the cap and every spark expires

For any sequence of `spawnSparks`/`stepSparks` calls with non-negative
`count` and `dtMs` values, the number of live sparks after each call SHALL
be at most `MAX_SPARKS`, and any spark SHALL be removed at or before its
age reaches `SPARK_LIFE_MS`.

**Validates: Requirements 17.9**

### Property 44: Beat light intensity stays within bounds and is silenced by reduced motion or idle

For any finite `nowMs`, any `bpm > 0`, any `energy` in `[0, 1]`, and any
`idle`/`reducedMotion` booleans, `beatLightIntensity(beatPulse(nowMs, bpm,
energy, idle, reducedMotion))` SHALL lie in `[BEAT_BASE, BEAT_MAX]`, and
SHALL equal `BEAT_BASE` whenever `idle` or `reducedMotion` is `true`.

**Validates: Requirements 17.10, 17.8**

### Property 45: Frame cap only ever returns 30 or 60, and never 60 when capped

For any booleans `saver`, `slow`, and any boolean `quiet`,
`frameCapFor(saver, slow, quiet)` SHALL return `30` whenever any of the
three is `true`, and SHALL return `60` only when all three are `false`.

**Validates: Requirements 17.11, 15.18**

### Property 46: Touch hit area never shrinks below the minimum and never exceeds the neighbour pitch

For any `projectedPx >= 0` and any `pitchPx >= 44`, `hitAreaPx(projectedPx,
pitchPx)` SHALL return a value at least `44` and at most `pitchPx`.

**Validates: Requirements 17.5**

### Property 47: Silhouette shapes cover every joint with a positive width

For any `Pose` and any positive canvas `width`/`height`,
`silhouetteShapes(pose, width, height)` SHALL return one shape per body
segment (torso, head, two arm segments per side, two leg segments per
side) with every shape's `width` strictly greater than `0`.

**Validates: Requirements 15.15**

### Property 48: Garment spec covers shoulders to ankles with plain colours

For any `sex` in `{male, female}`, `garmentSpec(sex)` SHALL cover the vertical
extent from the shoulder height fraction down to the ankle height fraction of
the character height (`top >= SHOULDER_FRACTION` and `bottom <= ANKLE_FRACTION`,
with the union of its parts' vertical ranges having no gap between them), SHALL
have every radius, sleeve length, and profile radius strictly greater than `0`,
and SHALL use only plain colours: every part has a numeric `color` and no
texture, `map`, pattern, emblem, or text field.

**Validates: Requirements 15.13**

### Property 49: clampToPlatform keeps the footprint inside the Arrange_Area

For any `Placement` with finite `x`, `z`, `rotY` (coordinates from -50 to 50),
`clampToPlatform(p)` SHALL return a placement whose rotated footprint
(`footprintHalf`) lies inside `ARENA` on both axes, SHALL keep `rotY`
unchanged, and SHALL return an equal placement when applied to its own result
(idempotent); a placement already inside the area SHALL be returned unchanged.

**Validates: Requirements 22.4, 22.14**

### Property 50: settle keeps instruments apart and inside the area

For any 1 to 3 placements inside `ARENA` with any `rotY`, `settle` SHALL NOT
return `null`, and the placements it returns SHALL have the same length and
order, every footprint SHALL lie inside `ARENA`, and every pair SHALL satisfy
`|dx| >= hxA + hxB + MIN_GAP` or `|dz| >= hzA + hzB + MIN_GAP`.

**Validates: Requirements 22.4, 22.12**

### Property 51: separate is idempotent and leaves separated input alone

For any 1 to 3 placements (coordinates from -10 to 10), applying `separate`
twice SHALL give the same result as applying it once, and for any input whose
pairs already satisfy the separation rule `separate` SHALL return it unchanged.

**Validates: Requirements 22.4**

### Property 52: snapRotation returns multiples of the step

For any finite `deg` and any `step` in `{5, 15, 45, 90}`, `snapRotation(deg, step)`
SHALL lie in `(-180, 180]`, SHALL be a multiple of `step` modulo 360, and SHALL
differ from `deg` by at most `step / 2` modulo 360; `snapRotation` applied to
its own result SHALL return the same value.

**Validates: Requirements 22.6, 22.7**

### Property 53: applyTwist adds the angle modulo a full turn

For any finite `rotY` in `(-180, 180]` and any finite `angleDelta`,
`applyTwist(rotY, angleDelta)` SHALL lie in `(-180, 180]` and SHALL equal
`rotY + angleDelta` modulo 360, and `applyTwist(applyTwist(r, a), -a)` SHALL
equal `r`.

**Validates: Requirements 22.6**

### Property 54: orbitClamp bounds the view and orbitPosition respects the zoom

For any `CameraView` (fields finite or not), `orbitClamp(view)` SHALL return
`yaw` in `[-60, 60]`, `pitch` in `[12, 60]`, and `zoom` in `[0.6, 1.6]`, SHALL
equal its own input when the input is already in range (idempotent), and SHALL
replace a non-finite field with its default. For any `CameraFrame` and any
clamped view, the distance from `orbitPosition(frame, view)` to `frame.target`
SHALL equal `frame.distance * view.zoom` within `1e-9` relative error, and for
`DEFAULT_VIEW` the position SHALL equal `frame.position` within `1e-9`.

**Validates: Requirements 22.5, 17.1**

### Property 55: Layout round trip

For any in-range `Layout` (items for any subset of picker ids with positions
inside the Arrange_Area and `rotY` in `(-180, 180]`, camera in range, no
negative zero), `parseLayout(JSON.parse(serialiseLayout(layout)))` SHALL equal
`layout`.

**Validates: Requirements 22.13, 22.15**

### Property 56: parseLayout falls back to defaults per field and never throws

For any JSON value (including `null`, arrays, strings, numbers, objects with
wrong types, unknown picker ids, `NaN` or out-of-range numbers), `parseLayout`
SHALL NOT throw, SHALL return only the six picker ids as `items` keys, SHALL
clamp every kept position into the Arrange_Area, SHALL return a camera inside
the `orbitClamp` ranges, SHALL use the default for every invalid or missing
field, and SHALL keep every valid field unchanged.

**Validates: Requirements 22.14**

### Property 57: Instruments keep at least the Size_Floor of their alone width

For any `count` in `2..3`, any `aspect` from 0.4 to 2.4, any model instrument
box of width `BASE_FOOTPRINT`, height from 0.8 to 1.6, and depth from 0.3 to
0.5, let `box(count)` be the union of the model boxes placed at
`layoutSlots(count, aspect)` and let each instrument's projected width be the
NDC x-range of its 8 corners under `fitCameraToBox(box(count), aspect)` and
`projectToNdc`. The smallest projected width over the instruments SHALL be at
least `SIZE_FLOOR[orientation][count]` times the projected width of the same
box under `fitCameraToBox` alone, where `orientation` is `portrait` for
`aspect < 1` and `landscape` otherwise. The measured model and tolerance are
those of "Instrument size by aspect ratio"; the test also asserts that no value
of `SIZE_FLOOR` is below the table in the design.

**Validates: Requirements 20.2**

### Property 58: Adungu string specs are thin, attached peg to holder, and in order

For any `n` in `1..24`, any `i` in `0..n-1`, and any `innerScale` from 0.3 to 3,
`stringSpec(i, n, innerScale)` SHALL satisfy `radius * innerScale` in
`[0.004, 0.006]`; `peg` SHALL equal `neckAt(pegT)` with `pegT` in `[0, 1]`;
`holder.y` SHALL equal the soundboard height and `holder.x` SHALL lie inside the
soundboard's x range; `length` SHALL equal the peg to holder distance and be
greater than 0; and for `i < j` the `pegT` of string `i` SHALL be greater than
that of string `j` (strings keep the Tuning_Data order along the neck).

**Validates: Requirements 21.1, 21.2, 21.4**

### Property 59: String vibration is bounded, pinned at the ends, and finishes

For any `u` in `[0, 1]` and any `ageMs` (including negative and very large
values), `|stringOffset(u, ageMs, false)|` SHALL be at most `STRING_AMP`; the
offset SHALL be `0` for `u` equal to 0 or 1 (within `1e-9`), for
`ageMs >= STRING_VIB_MS`, and for `ageMs < 0`; and `stringOffset(u, ageMs, true)`
SHALL be `0` for every `u` and `ageMs`.

**Validates: Requirements 21.5, 21.6**

### Property 60: eventsBetween partitions a Take across consecutive windows

For any list of Note_Events (any times, in any order, duplicates allowed) and
any strictly increasing boundaries `b0 < b1 < ... < bn`, the concatenation of
`eventsBetween(events, b[i], b[i+1])` for `i` in `0..n-1` SHALL equal, as a
multiset and in order, the events of the sorted list with `b0 <= t < bn`: no
event is lost and none is returned twice. Each returned event SHALL satisfy
`from <= t < to`, and `eventsBetween(events, a, b)` SHALL be empty when `b <= a`.

**Validates: Requirements 23.6, 23.7, 25.13**

### Property 61: A finished draft has ordered, paired events and no stuck note

For any sequence of `(deltaMs >= 0, targetId, type)` calls (including `up` with
no `down`, a second `down` while open, and an end time earlier than the last
event), `recordEvent` applied in order and then `finishDraft` SHALL return a
Take whose events are in non-decreasing `t`, all with `0 <= t <= durationMs`,
where for each Target the events alternate `down`, `up`, `down`, `up`, and so
on, starting with `down` and ending with `up`, so that `pairNotes` returns no
pair with `upT === null`. Replaying the events in order through a held-set
(add on `down`, remove on `up`) SHALL leave the held-set empty.

**Validates: Requirements 23.1, 23.2, 23.3**

### Property 62: normaliseEvents yields ordered, paired events and is idempotent

For any list of events (any `t`, including negative, fractional, and past
`endMs`; unpaired and repeated types) and any `endMs >= 0`,
`normaliseEvents(events, endMs)` SHALL return events with `t` in `[0, endMs]`,
non-decreasing, alternating per Target starting with `down` and ending with
`up`, and `normaliseEvents(normaliseEvents(events, endMs), endMs)` SHALL equal
`normaliseEvents(events, endMs)`. Every `down` of the input whose `t` lies in
`[0, endMs]` and that is not followed by a repeated `down` for the same Target
SHALL appear in the output.

**Validates: Requirements 23.3, 25.8**

### Property 63: planActivation keeps the limit and restores to a known set

For any `current` set of 1 to 3 distinct picker ids and any `needed` list of
distinct picker ids (0 to 6): when `needed` is empty or contained in `current`,
`active` SHALL equal `current` and `unchanged` SHALL be `true`; otherwise
`active` SHALL equal `needed.slice(0, 3)`, `unchanged` SHALL be `false`,
`active` SHALL contain no duplicate and between 1 and 3 ids, and `undisplayed`
SHALL equal `needed.slice(3)`. The result SHALL never depend on the order of
`current`.

**Validates: Requirements 23.8, 23.9, 23.10**

### Property 64: Pause keeps the position and Play resumes from it

For any starting position `p >= 0`, any times `t0 <= t1 <= t2 <= t3`, and a
Transport entered into playing at `t0` with position `p`, applying `pause` at
`t1` SHALL give mode `paused` with `positionAt(state, t)` equal to
`p + (t1 - t0)` for every `t >= t1`; applying `play` at `t2` SHALL then give
mode `playing` with `positionAt(state, t2)` equal to `p + (t1 - t0)` and
`positionAt(state, t3)` equal to `p + (t1 - t0) + (t3 - t2)`.

**Validates: Requirements 24.6, 24.7**

### Property 65: Stop resets, and the Transport stays valid under any action sequence

For any state reachable from `IDLE` by any sequence of actions
(`record` with an optional `fromMs`, `recordEnd`, `play`, `pause`, `toggle`,
`stop`, `ended`) at non-decreasing times, the mode SHALL be one of `idle`,
`recording`, `playing`, `paused`; `posMs` and `positionAt` SHALL be finite;
`stop` SHALL give `{ mode: 'idle', posMs: 0 }` from every state; `pause` and
`play` SHALL leave a `recording` state unchanged; `pause` from `idle` SHALL
leave the state unchanged; `positionAt` SHALL be non-decreasing in `nowMs` for
`playing` and `recording`, and a `nowMs` earlier than `sinceMs` SHALL not move
the position backwards.

**Validates: Requirements 24.1, 24.4, 24.5, 24.8, 24.9, 24.10**

### Property 66: quantize is idempotent and stays within half a step

For any `bpm` in 60 to 180 (and any value, for the clamping case), any
`tMs >= 0`, and `division` 16, with `step = barMs(bpm) / 16`:
`quantize(quantize(t)) === quantize(t)` (within `1e-9`), `|quantize(t) - t|` is at
most `step / 2 + 1e-9`, and `quantize(t) / step` is a whole number (within
`1e-9`); with `division` `'off'`, `quantize(t) === t`. For any `bars` in 1, 2, 4,
`quantizeInLoop` SHALL be idempotent and SHALL return a value in
`[0, loopLengthMs(bpm, bars) - 1]`.

**Validates: Requirements 25.9, 25.8**

### Property 67: loopLengthMs follows the formula and clamps its inputs

For any `bpm` in 60 to 180 and any `bars` in 1, 2, 4,
`loopLengthMs(bpm, bars)` SHALL equal `bars * 4 * 60000 / bpm` within `1e-9`
relative error, SHALL be at most 16000 ms and at least 1333 ms, and SHALL equal
`bars * barMs(bpm)`. For any value that is not a finite number, `clampBpm` SHALL
return 100; for any finite number it SHALL return a whole number in `[60, 180]`
that equals the input when the input is already a whole number in range;
`clampBars` SHALL return 1 for any value other than 1, 2, 4.
`exportDurationMs(bpm, bars, n)` SHALL equal `n * loopLengthMs(bpm, bars) + 1000`.

**Validates: Requirements 25.2, 25.15**

### Property 68: scheduleWindow returns each unmuted event exactly once per loop pass

For any list of up to 8 Layers (random `muted` flags, events in
`[0, loopMs)`), any `loopMs` from 1333 to 16000, any `loopStartMs >= 0`, and any
strictly increasing boundaries `b0 < ... < bn` that span any number of passes,
the concatenation of `scheduleWindow(layers, loopMs, loopStartMs, b[i], b[i+1])`
SHALL equal `scheduleWindow(layers, loopMs, loopStartMs, b0, bn)` as a multiset
and in time order; for every pass `k >= 0` whose full range lies inside
`[b0, bn)`, the events whose `atMs` lies in
`[loopStartMs + k * loopMs, loopStartMs + (k + 1) * loopMs)` SHALL be exactly
the events of the unmuted Layers, each once, at `loopStartMs + k * loopMs + e.t`;
and every `atMs` SHALL lie in `[from, to)`.

**Validates: Requirements 25.13, 25.7**

### Property 69: scheduleWindow returns nothing from muted Layers or before the loop start

For any list of Layers, any window, and any `loopStartMs`, no returned event
SHALL carry the `layerId` of a muted Layer, every returned event SHALL have
`atMs >= loopStartMs`, and when all Layers are muted or the list is empty the
result SHALL be empty. After `toggleMute` on a Layer, the result for the same
window SHALL contain none of that Layer's events, and after a second
`toggleMute` SHALL contain them again.

**Validates: Requirements 25.12, 25.13**

### Property 70: Click times fall on the beat grid exactly once per window partition

For any `bpm` in 60 to 180, any `loopStartMs >= 0`, and strictly increasing
boundaries `b0 < ... < bn`, the concatenation of `clickTimes(bpm, loopStartMs, b[i], b[i+1])`
SHALL equal `clickTimes(bpm, loopStartMs, b0, bn)`; every click `atMs` SHALL
satisfy `(atMs - loopStartMs) / beatMs(bpm)` is a whole number, `atMs >= loopStartMs - barMs(bpm)`, and lies in
`[from, to)`; `accent` SHALL be `true` exactly when `(atMs - loopStartMs)` is a
multiple of `barMs(bpm)`.

**Validates: Requirements 25.4, 25.5, 25.13**

### Property 71: Layers never exceed 8, and mute, delete, and clear behave as set operations

For any sequence of operations (`addLayer` with random events, `toggleMute`,
`deleteLayer`, `clearLayers`) from the empty list, the number of Layers SHALL
never exceed 8; `addLayer` on a list of 8 SHALL return `added: false` and the
same Layers; `addLayer` on a shorter list SHALL return `added: true` and one
more Layer; `deleteLayer` SHALL remove exactly the Layer with that id and keep
the others in order; `toggleMute` SHALL change only the `muted` flag of that
Layer; `clearLayers` SHALL return an empty list; and a missing id SHALL leave the
list unchanged.

**Validates: Requirements 25.11, 25.12**

### Property 72: A recorded Layer's events lie inside the loop, ordered and paired

For any list of raw events (any `t` including negative and beyond the loop, any
Targets, unpaired `up` and repeated `down`), any `bpm` in 60 to 180, any `bars`
in 1, 2, 4, and any `division`, `buildLayer(raw, bpm, bars, division)` SHALL
return at most 500 events, each with `0 <= t < loopLengthMs(bpm, bars)`, in
non-decreasing `t`, alternating `down` and `up` per Target and ending with `up`.
When `division` is 16, the `t` of every event before the end-closing `up` SHALL be a
multiple of the step or equal to `loopLengthMs - 1` (the clamp).

**Validates: Requirements 25.8, 25.9, 25.6**

### Property 73: The scheduler fires every event once at anchor plus its time, within the lookahead

For any finite sorted list of `ScheduledEvent`s with `atMs` from 0 to 20000, any start
position `p0` from 0 to 20000, and any sequence of tick times with gaps from 1 ms
to 100 ms driven by a fake clock, running the scheduler to its end SHALL call
`fire` exactly once for each event with `atMs >= p0`, in non-decreasing
`atMs`, never for an event with `atMs < p0`, with `whenSec` equal to
`anchorSec + (atMs - p0) / 1000` within `1e-9`, and with `whenSec - nowSec` at
the time of the call at most `(LOOKAHEAD_MS + gap) / 1000 + START_DELAY_S`. After `pause()`
returns position `q`, no further `fire` SHALL occur, and a `start(q, source)` SHALL fire
exactly the events with `atMs >= q` that were not fired before the pause or had
`whenSec` after the pause time.

**Validates: Requirements 23.7, 24.6, 24.7, 25.13**

### Property 74: releaseAll leaves no held or lit replayed Target

For any sequence of `fire` calls with `down` and `up` events for any Targets
(including repeated `down`, stray `up`, and `click` events) followed by
`releaseAll`, the fake Sound_Engine SHALL have received `releaseTarget` for every
Target that was held, `heldIds` SHALL be empty, every Target that was lit SHALL
have received `setLit(id, false)` as its last call, and no visual timer SHALL
remain. For any `releaseTargets(ids)`, only the listed Targets SHALL be released and
unlit, and the others SHALL stay held.

**Validates: Requirements 24.6, 24.8, 25.12, 23.6**

### Property 75: Loop_Set round trip

For any valid `LoopSet` (`bpm` whole in 60 to 180, `bars` in 1, 2, 4, `quantize`
`'off'` or 16, `click` boolean, 0 to 8 Layers with unique ids, a `muted` flag,
and normalised events inside the loop, at most 500 per Layer),
`parseLoopSet(JSON.parse(serialiseLoopSet(s)))` SHALL equal `s`.

**Validates: Requirements 25.17**

### Property 76: parseLoopSet never throws and returns a valid set

For any JSON value (including `null`, arrays, strings, numbers, objects with wrong
types, more than 8 Layers, events with bad times or types, duplicate ids, huge
arrays), `parseLoopSet` SHALL NOT throw and SHALL return a set whose `bpm` is a
whole number in `[60, 180]`, `bars` in 1, 2, 4, at most 8 Layers each with at
most 500 normalised events inside the loop, unique ids, and which uses the default
for every missing or invalid field while keeping every valid field unchanged.

**Validates: Requirements 25.17, 25.18**

## Testing Strategy

- **Unit tests** (Vitest): fixed instrument catalog counts (Requirement
  2.1, 2.3), the six Core_Instrument labels and TBC marks (2.12, 2.13),
  the six lesson files, one per instrument (4.2), About screen
  consultant display and Future_Instrument list (8.2, 8.5), PWA manifest
  fields (6.2), picker shows xylophone disabled with reason (2.14),
  reduced-motion detected at load and on a mocked `change` event (7.6) —
  one example each is enough since these are static/content facts, not
  generative logic. Added for Requirements 10 to 14: every shipped
  `data/drums.json` entry has `status: "TBC"` (10.7); the shipped
  engalabi entry has a higher `fundamentalHz`, a higher high-mode energy
  share under `modeGains('edge')`, and a longer max `decaySec` than each
  shipped engoma entry (10.5, a fixed 4-entry fixture, not a generator);
  each of the six Stage builder functions returns a non-empty `Group` and
  every playable mesh carries `userData.targetId` (14.2); the scene
  contains one `DirectionalLight` with `castShadow` and one
  `HemisphereLight` (14.3); a mocked raycast hit calls `onPlay` with the
  intersected mesh's `targetId`, and a miss calls neither (14.4); several
  simultaneous mocked pointer ids each resolve and play their own Target
  (14.5); `createStage` throwing during mount falls back to the
  Fallback_View for the session (14.7); the Background_Singers toggle
  defaults to `true` (13.7); pressing an assigned key calls `onPlay` with
  the mapped Target id and releasing it calls `onRelease` for held
  Targets (11.4, 11.5); `measureDist` sums all non-shell JS chunks into
  one `STAGE` entry before `checkBudget` runs (14.6).
- **Property tests** (Vitest + fast-check, `numRuns: 100` minimum): the 35
  properties above (Properties 1 to 23 unchanged except the amended 8 and
  19; Properties 24 to 35 new), each tagged `Feature: omuziki-studio,
  Property N: <title>` and placed next to the module it exercises (e.g.
  `voice-pool.test.ts`, `groove.test.ts`, `dancer.test.ts`,
  `drum-params.test.ts`, `keymap.test.ts`, `stage/layout.test.ts`).
- **Perf/integration checks** (manual + scripted on Reference_Device, not
  PBT): 2D shell first paint (1.1), instrument switch time (1.4),
  input-to-sound latency (3.2), offline operation after first load (6.1),
  Active_Set change time (12.3) — these depend on real browser/device
  timing and are measured and recorded in `docs/`, not generated.
- **Code audit checks** (lint rule or manual review, not PBT): no network
  audio downloads (3.1, 10.6), no network calls in Recorder (5.5), no
  personal data collection (8.3), no model/texture file imports in
  `src/lib/stage` (14.2), `// TODO(cultural-review)` present where
  `data/drums.json` is read (10.7), Background_Singers connect to
  `masterGain` so the Recorder captures them (13.10), Ghost_Dancer and
  Background_Singers drawing/synthesis code and docs carry no costume,
  mask, ritual imagery or lyrics (13.4, 13.6, 13.11).
- **Unit tests, added for Requirements 15 to 18**: `validateDancerData` accepts
  a well-formed 4 to 6 clip table and rejects one with no `idle` clip, more
  than 3 `dance` clips, or an out-of-range `intensity` (16.2); the About
  credits string contains the text of `public/models/LICENSE-quaternius.txt`
  (15.17); `dancerCount` returns 0/1/2/3/4 for the nine `(mode, who)`
  combinations (15.6); a mocked `loadDancerAssets` rejection leads
  `Stage3D.svelte` to call `onDancerFail` and `App.svelte` mounts
  `GhostDancer` (15.16); the Settings_Drawer opens, traps focus, and closes on
  Escape (17.7, code audit for the a11y hook); the devpost sync hook file is
  valid JSON, matches `src/lib/x.ts` and `data/tunings.json`, and rejects
  `docs/devpost-submission.md` (18.1).
- **Property tests, added for Requirements 15 to 18**: Properties 36 to 47
  above, each tagged `Feature: omuziki-studio, Property N: <title>`, numRuns
  100 minimum, placed next to `dancers.ts`, `settings.ts`, `frame.ts`,
  `fx.ts`, `layout.ts` (amended Property 35), and `dancer.ts`.
- **Perf/integration checks, added**: Stage frame time with dancers on, median
  and 95th percentile (17.11); measured size of the three `.glb` files
  (16.5); instrument share of canvas width/height at 1, 2, and 3 active
  instruments, screenshots recorded in `docs/performance.md` (17.1).
- **Tests added for Requirements 19 to 22**: Properties 49 to 59 above plus the
  amended Properties 35 and 39 (placed next to `arrange.ts`, `layout.ts`,
  `builders/adungu-spec.ts`, `settings.ts`, `numRuns >= 100`). Example tests:
  `isCompact` at 699, 700, 699.9, `NaN`; `watchCompact` reports the initial value
  and a mocked `change` event; the chip picker renders six chips of at least 44
  by 44 px with TBC marks and no English subtitle; the wide picker keeps the
  72 px cards; `arrangeKeyAction` maps arrows, brackets, Tab, Shift+Tab, Escape,
  and nothing else; `nextSelection` returns `'leave'` after the last instrument;
  `gestureDelta` returns 90 degrees for a quarter turn and scale 2 for doubled
  distance; with the mocked renderer, a pointer on an instrument while arranging
  plays nothing and moves it, a drag on empty space changes only the camera view,
  a held Target is released when arranging turns on, a string hit under normal
  motion starts a vibration and under reduced motion none, and the adungu builder
  returns tube geometry for the neck and every string (no `BoxGeometry` string).
- **Perf/integration checks, added for Iteration 4**: no page scroll at 465 px
  wide in Play mode with the record bar visible (measured by hand on the
  Reference_Device and in browser dev tools at 465 x 850, 360 x 640, and 320 x
  568; screenshots in `docs/performance.md`); instrument share of canvas width at
  1, 2, and 3 active instruments in portrait and landscape; frame time while an
  adungu string vibrates and while dragging.
- **Code audit checks, added**: the amended asset audit in `stage.test.ts`
  (model/addon allow-list, Requirement 16.11); no `fetch(` added to
  `src/lib` (dancer loading goes through `GLTFLoader.loadAsync`, Requirement
  16.9 cross-checked against `no-network.test.ts`); `assets-src/` appears in
  `.gitignore` (16.12); the Spirit_Material and clothing review is recorded
  once in `docs/instrument-notes.md`, not automated (15.12, 15.13); the
  devpost sync hook never writes a file other than
  `docs/devpost-submission.md` is a manual review of the hook's prompt, not a
  runtime check.
- **Tests added for Requirements 23 to 25**: Properties 60 to 76 above, each in
  its own file `<module>.pNN.test.ts` next to `take.ts`, `transport.ts`,
  `looper.ts`, `loop-store.ts`, `audio/scheduler.ts`, and `audio/replay-sink.ts`,
  `numRuns >= 100`. Example tests: `spaceToggles` is true for a plain Space on
  the page body in Play mode and false for a button target, a text field, a
  `role="tab"` target, Ctrl+Space, a repeat, Learn mode, Arrange mode, and
  while recording (24.11); `MAX_TAKES` drops the oldest Take (23.4); the draft
  stops at 4000 events (23.5); `formatTakePosition(7000, 12000)` is `0:07 / 0:12`
  (24.13); `loopPositionLabel` gives bar 2 beat 3 at the right time and a
  Count_In number for a negative position (25.19); `latencyOffsetMs` clamps to
  0 and 150 and returns 0 for `undefined` and `NaN` (25.10); with a fake
  `AudioContext`, `playTarget(id, undefined, when)` creates each voice with start
  time `when`, defers `recordHit`, and `cancelScheduled` clears the timers; a
  `Voice.stop(ms, at)` ramps from `at`; `playClick` connects to `clickGain` and
  never to `masterGain` (25.4); a Session with fakes: recording a Take stores
  presses and releases and ignores replayed events (23.1, 23.12); Play
  auto-activates the Take's instruments and Stop restores them, and
  `userChangedActive` cancels the restore (23.8, 23.11); a Take that uses four
  instruments activates three and sets the notice (23.10); Pause then Play
  continues from the same position (24.6, 24.7); a Layer record runs Count_In,
  records one loop, adds the Layer, and keeps playing (25.5, 25.6); Stop in the
  Count_In discards the Layer (25.6); the ninth Layer is refused with the
  notice (25.11); tempo controls are locked with Layers (25.3); Export captures
  `exportDurationMs` and calls `shareOrDownload` once (25.15), and Stop during
  Export discards the Blob; the Loop_Set is saved after each change (25.17).
  Component tests: the Transport buttons are at least 44 by 44 px with labels,
  the Play button flips between "Play" and "Pause" with `aria-pressed`, Record has
  `aria-pressed`, the More button has `aria-expanded`, the mute buttons have
  `aria-pressed` and a name that includes the Layer number, and under reduced
  motion no progress bar renders (24.2 to 24.4, 24.14, 25.1, 25.12, 25.20).
- **Perf/integration checks, added for Iteration 5**: measured by hand on the
  Reference_Device and recorded in `docs/performance.md`: drift of a 4-bar loop
  at 100 BPM over 2 minutes (the Layer's first event against the click, by
  listening and by a recording), main-thread cost of one scheduler tick, record
  bar visible and no page scroll at 465 x 850, 360 x 640, and 320 x 568 with the
  four-button row and with the More overlay open, and frame time while a Take
  replays with three instruments lit.
- **Code audit checks, added**: no `fetch`, `XMLHttpRequest`, or `sendBeacon` in
  `take.ts`, `transport.ts`, `looper.ts`, `loop-store.ts`, `session.ts`,
  `audio/scheduler.ts`, or `audio/replay-sink.ts` (5.5, 23.15); the only new
  `localStorage` key is `omuziki.loop.v1` and nothing from a Take is stored
  (23.15, 25.17); the click gain is not connected to `masterGain` (25.4); the docs
  and About text carry no tempo or rhythm claim (25.21).
