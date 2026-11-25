# Design Document: Omuziki Studio

## Overview

Omuziki Studio is a Svelte 5 + Vite PWA that lets a user tap six on-screen
Core_Instruments (drums, xylophone, flute, adungu, akogo, enkwanzi), hear
synthesized Web Audio sound, follow JSON-defined Learn Mode lessons, and
record/share their playing. All timing, voice, size, and tuning-count
limits referenced below are defined once in `.kiro/steering/tech.md`
(`Budget`, `Reference_Device`, voice limit, tolerance windows, xylophone
key count 8..49) and imported as constants — this design does not
redefine them. Future_Instruments (endongo, endingidi, ennanga,
sekitulege, ensaasi/endege, agwara/amakondeere) appear only as a list on
the About screen and have no Stage.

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
  key: string;           // keyboard key for Fallback_View, Requirement 7.3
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

export function drumParams(zone: 'centre' | 'edge'): {
  noiseMix: number; filterHz: number;
}; // Req 3.3

export function pickShareAction(supportsShareFiles: boolean): 'share' | 'download'; // Req 5.3/5.4
```

`VoicePool.trigger` enforces `MAX_VOICES`: if adding a voice would exceed
the limit, it calls `stop(releaseFadeMs)` on the oldest voice (by
`startedAt`) before appending the new one (Requirement 3.4). Triggering
several targets in the same tick (one `trigger` call per target id) covers
simultaneous touch (Requirement 1.3): each touched Target id yields one
active voice, up to the limit.

Drum zone (`centre`/`edge`) maps to distinct synthesis parameters via
`drumParams` (Requirement 3.3) — centre favors a lower filter cutoff and
less noise mix (fundamental-heavy "thump"), edge favors a higher cutoff and
more noise mix ("crack").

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
`<a>` fallback (Requirement 5.3, 5.4). No network calls are made anywhere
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

### Keymap (`src/lib/keymap.ts`)

```typescript
export function buildKeymap(targets: Target[]): Map<string, string>; // key -> targetId, Req 7.3
```

Built once from the `Target[]` catalog; each `Target.key` is assumed
unique by content authoring, and `buildKeymap` is tested to reject/report
collisions rather than silently dropping a target.

### Budget Checker (`scripts/check-budget.ts`, build-time only)

```typescript
export interface BundleSize { name: string; bytes: number; }
export interface BudgetLimits { [bundleName: string]: number; }
export function checkBudget(sizes: BundleSize[], limits: BudgetLimits):
  { ok: true } | { ok: false; name: string; bytes: number; limit: number };
```

Run after `vite build`; on `ok: false` the script prints the offending
bundle and exits 1 (Requirement 6.3).

## Data Models

`data/tunings.json` (Requirement 2.2, 2.5):

```json
{
  "entries": [
    { "instrumentId": "drum-low", "name": "TBC", "status": "TBC" },
    { "instrumentId": "drum-mid", "name": "TBC", "status": "TBC" },
    { "instrumentId": "drum-high", "name": "TBC", "status": "TBC" },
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

### Property 8: Centre and edge produce different timbre parameters

For any drum, `drumParams('centre')` and `drumParams('edge')` SHALL differ
in at least one of `noiseMix` or `filterHz`.

**Validates: Requirements 3.3**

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

### Property 19: Keymap covers every Target with no collisions

For any `Target[]` with distinct `key` values, `buildKeymap` SHALL produce
a map containing exactly one entry per Target, each key mapping to its
Target's id, with no two Targets mapped to the same key.

**Validates: Requirements 7.3**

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

## Testing Strategy

- **Unit tests** (Vitest): fixed instrument catalog counts (Requirement
  2.1, 2.3), the six Core_Instrument labels and TBC marks (2.12, 2.13),
  the six lesson files, one per instrument (4.2), About screen
  consultant display and Future_Instrument list (8.2, 8.5), PWA manifest fields (6.2), picker shows
  xylophone disabled with reason (2.14), reduced-motion detected at load
  and on a mocked `change` event (7.6) — one example each is enough
  since these are static/content facts, not generative logic.
- **Property tests** (Vitest + fast-check, `numRuns: 100` minimum): the 23
  properties above, each tagged `Feature: omuziki-studio, Property N:
  <title>` and placed next to the module it exercises (e.g.
  `voice-pool.test.ts`, `lesson-engine.test.ts`).
- **Perf/integration checks** (manual + scripted on Reference_Device, not
  PBT): 2D shell first paint (1.1), instrument switch time (1.4),
  input-to-sound latency (3.2), offline operation after first load (6.1) —
  these depend on real browser/device timing and are measured and
  recorded in `docs/`, not generated.
- **Code audit checks** (lint rule or manual review, not PBT): no network
  audio downloads (3.1), no network calls in Recorder (5.5), no personal
  data collection (8.3).
