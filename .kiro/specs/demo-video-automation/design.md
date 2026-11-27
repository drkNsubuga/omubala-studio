# Design Document

## Overview

Demo_Pipeline is a set of TypeScript modules under `scripts/`, run with `tsx`/Node, that turns `docs/demo-story.json` plus recorded Shots into the Master_Video, Vertical_Cutdown, thumbnail, README GIFs and screenshots. It reuses the project's existing conventions: strict TypeScript, Vitest + fast-check, one module per concern, pure logic separated from I/O (see `scripts/check-budget.ts` for the established pattern of a pure function plus a thin `main()`).

The pipeline has five stages, each an npm script, chained by `demo:all`:

```
demo:lint   → Script_Linter checks docs/demo-story.json against Ground_Rules
demo:tts    → TTS_Provider synthesises voice-over, cached by Script_Hash
demo:shots  → Playwright MCP records Automated_Shots (+ Audio_Capture) against dist/ or Vite preview; Manual_Shots are checked for presence
demo:build  → Assembler computes the timeline, builds captions, mixes audio, calls ffmpeg for Master_Video, Vertical_Cutdown, thumbnail, GIFs, screenshots
demo:check  → Media_Checker verifies every output against Requirement 14's limits and the Media_Budget
```

Every stage is a Node process that reads its inputs from disk, does its work, and writes its outputs to disk, so any stage can be rerun independently. `demo:all` runs them in order and stops at the first failure.

## Architecture

```
docs/demo-story.json          (Story_Script, authored)
assets-src/shots.json         (Shot_Manifest, generated + hand-edited for Manual_Shots)
assets-src/manual/            (Manual_Shot recordings, git-ignored)
.demo-cache/                  (TTS_Cache, git-ignored)
dist-media/                   (all generated media, intermediate + final)
docs/media/                   (only the exact files named in docs/media/README.md)

scripts/demo/
  story-schema.ts        Scene/Story_Script types, loader, schema validation (16.1)
  script-linter.ts        Script_Linter: Ground_Rules checks, pure string/array functions
  tts-provider.ts         TTS_Provider interface + cloud provider + Piper_Fallback implementations
  tts-cache.ts             Script_Hash computation, on-disk TTS_Cache (fs calls isolated here)
  timeline.ts              Scene duration resolution, cumulative start times, total/duration guards
  shot-manifest.ts         Shot_Manifest types, pure status/eligibility functions
  shot-runner.ts           Playwright MCP driver: records Automated_Shots, clears storage, writes manifest
  audio-capture.ts         Playwright init-script capture hook (AudioContext wrap) + WAV encode + silence/offset checks
  caption-builder.ts       Caption line splitting, timing clamps, safe-area math, .srt format/parse
  mix.ts                   Pure gain/loudness-target math used by the Assembler's ffmpeg filter graphs
  assembler-plan.ts        Pure Assembler logic: vertical scene selection, 9:16 reframe rectangle, end-card URL validation, docs/media copy filter (Properties 24-26, 30)
  assembler.ts             ffmpeg command construction and invocation (Master_Video, Vertical_Cutdown, thumbnail, GIFs, screenshots); thin wrapper over assembler-plan.ts
  retry-budget.ts          Generic bounded re-encode-until-under-budget loop, used by video/thumbnail/GIF size limits
  media-checker.ts         Pure threshold-violation function + ffprobe-driven main()
  cost-report.ts           TTS usage aggregation and printing
  cli.ts                   npm script entry points (demo:lint, demo:tts, demo:shots, demo:build, demo:check, demo:all)
```

Each module with meaningful pure logic keeps file system, network, child-process and browser calls behind a thin wrapper (mirroring `measureDist`/`checkBudget` in `check-budget.ts`), so unit and property tests run without ffmpeg, Playwright or network access (Requirement 16.4, 16.5).

## Components and Interfaces

### story-schema.ts

```ts
export type StoryBeat = 'hook' | 'inspiration' | 'problem' | 'solution' | 'how-it-works' | 'kiro' | 'cta';

export interface Scene {
  id: string;
  beat: StoryBeat;
  voiceover: string;
  caption: string;
  shotRef: string;
  targetDurationMs: number;
  verticalEligible: boolean;
  /** Set when this Scene's caption carries a required TBC/disclosure phrase. */
  disclosure?: boolean;
}

export interface StoryScript {
  scenes: Scene[];
  urls: { repo: string; live: string };
}

export function loadStoryScript(raw: unknown): StoryScript; // throws on schema violation (1.3)
export const BEAT_ORDER: readonly StoryBeat[]; // ['hook', 'inspiration', ..., 'cta']
export function checkBeatOrder(scenes: readonly Scene[]): { ok: true } | { ok: false; reason: string };
export function checkAllBeatsPresent(scenes: readonly Scene[]): { ok: true } | { ok: false; missing: StoryBeat[] };
export function checkTargetDurationSum(scenes: readonly Scene[], maxMs: number): { ok: true } | { ok: false; totalMs: number };
export function checkVerticalEligibleSum(scenes: readonly Scene[], minMs: number, maxMs: number): { ok: true } | { ok: false; totalMs: number };
export function findMissingShotRefs(scenes: readonly Scene[], manifestShotIds: ReadonlySet<string>): { sceneId: string; shotRef: string }[];
```

### script-linter.ts

```ts
export interface Violation { sceneId: string; rule: string; detail?: string }

export function lintScene(scene: Scene): Violation[];       // placeholder, authenticity, counts, consultant, dance, brand rules
export function lintDisclosures(scenes: readonly Scene[]): Violation[]; // whole-script coverage rule (2.8)
export function lintStoryScript(script: StoryScript): Violation[];      // runs lintScene over every Scene + lintDisclosures
```

Each rule (`[__]` placeholder, authenticity-claim phrases, count/revenue patterns, consultant-naming phrases, traditional-dance phrases, disallowed brand names, music-bed/copyright phrases) is a small pure function `(text: string) => Match | null` composed by `lintScene`, so new Ground_Rules can be added as one more function in the list.

### tts-provider.ts / tts-cache.ts

```ts
export interface TtsRequest { text: string; voiceId: string; rate: number }
export interface TtsResult { bytes: Uint8Array; sampleRate: number }
export interface TtsProvider { id: string; synthesize(req: TtsRequest): Promise<TtsResult> }

export function selectProvider(env: Record<string, string | undefined>): TtsProvider; // reads DEMO_TTS_PROVIDER

export function computeScriptHash(req: TtsRequest, providerId: string): string; // SHA-256 (3.4, 3.7)

export interface TtsCache { get(hash: string): Promise<TtsResult | null>; put(hash: string, result: TtsResult): Promise<void> }
export function createFsTtsCache(dir: string): TtsCache; // writes under .demo-cache/ (git-ignored)

export async function synthesizeScene(
  scene: Scene,
  provider: TtsProvider,
  fallback: TtsProvider | null,
  cache: TtsCache,
): Promise<TtsResult>; // cache check → provider call → fallback on error → cache write (3.5, 3.6, 3.8, 3.9)
```

`synthesizeScene` sends only `scene.voiceover` as `req.text`; no other Scene field reaches the provider call (Requirement 3.11).

### timeline.ts

```ts
export function resolveSceneDurationMs(voiceoverMs: number, targetMs: number): number; // max(voiceoverMs+300, targetMs) (4.2)
export function computeDurations(scenes: readonly Scene[], voiceoverMsById: ReadonlyMap<string, number>): number[];
export function checkTotalDuration(durationsMs: readonly number[], maxMs: number): { ok: true } | { ok: false; totalMs: number; longest: { sceneId: string; ms: number }[] };
export function computeStartTimes(durationsMs: readonly number[]): number[]; // cumulative sum (4.4)
export function wavDurationMs(sampleCount: number, sampleRateHz: number): number; // 4.1
export function checkVoiceoverDuration(sceneId: string, ms: number | undefined): { ok: true } | { ok: false; sceneId: string }; // 4.1, 4.5: fails when ms is undefined, NaN or <= 0
```

`computeDurations` calls `checkVoiceoverDuration` for every Scene that has voice-over audio; a failure is reported with the Scene id and exits non-zero (4.5).

### shot-manifest.ts

```ts
export type ShotStatus = 'present' | 'missing';
export interface ShotEntry {
  id: string;
  kind: 'automated' | 'manual';
  path: string;
  durationMs: number;
  status: ShotStatus;
  instructions?: string;       // Manual_Shot only (6.1)
  keyPressTimestampsMs?: number[]; // Automated_Shot audio-alignment data (7.6)
}

export function resolveManualShotStatus(entry: ShotEntry, exists: (path: string) => boolean): ShotStatus; // 6.2
export function checkReleaseReady(entries: readonly ShotEntry[], isRelease: boolean): { ok: true } | { ok: false; missing: string[] }; // 6.4
```

### audio-capture.ts

Drives the decision in [Audio_Capture_Decision](#audio_capture_decision). The capture hook is injected only by the Playwright test driver (`shot-runner.ts`) through `page.addInitScript`, so it runs before any app script. Nothing is added to `src/`: there is no `window.__omubalaEngine` hook and no `DEMO_CAPTURE` flag in production code.

```ts
export interface CaptureHook {
  start(): void;
  stop(): Promise<{ pcm: Float32Array[]; sampleRateHz: number }>;
}
/**
 * Returns the init-script source for page.addInitScript (runs before page load). It:
 *  1. wraps window.AudioContext so every created context also gets ctx.createMediaStreamDestination();
 *  2. patches AudioNode.prototype.connect so any connection whose target is ctx.destination
 *     is also connected to that context's capture destination;
 *  3. exposes start/stop on a test-only window global that lives only in the Playwright page,
 *     starting a MediaRecorder on the capture destination's stream.
 */
export function installCaptureHook(): string;

export function encodeWav(pcm: Float32Array[], sampleRateHz: number): Uint8Array; // always 48000 Hz output (7.2)
export function detectSilence(pcm: Float32Array, thresholdDbfs: number): boolean; // 7.7
export function checkAudioVideoOffset(keyPressMs: number, detectedOnsetMs: number, maxOffsetMs: number): { ok: boolean; offsetMs: number }; // 7.5
```

### caption-builder.ts

```ts
export function splitCaptionLines(text: string, maxCharsPerLine: number, maxLines: number): string[][]; // chunks of <=2 lines (9.2)
export function clampCueDurationMs(rawSpanMs: number, minMs: number): number; // 9.3
export function safeAreaMarginPx(frameHeightPx: number, percent: number): number; // 9.4
export function contrastRatio(fg: [number, number, number], bg: [number, number, number]): number; // WCAG, 9.5
export interface Cue { text: string; startMs: number; endMs: number }
export function formatSrt(cues: readonly Cue[]): string;
export function parseSrt(srt: string): Cue[]; // round trip with formatSrt (9.6)
export function disclosureCueSpan(sceneStartMs: number, voiceoverMs: number): Cue; // 9.7
```

### assembler-plan.ts

Holds the pure planning logic that `assembler.ts` calls, so it can be tested without ffmpeg. It is the home of the logic behind Properties 24, 25, 26 and 30.

```ts
export function selectVerticalScenes(scenes: readonly Scene[]): Scene[]; // eligible subset in original order (10.1, 10.4)

export interface CropRegion { x: number; y: number; width: number; height: number }
export interface ReframeRect { x: number; y: number; width: number; height: number; scale: number; outWidth: 1080; outHeight: 1920 }
export function computeReframeRect(srcW: number, srcH: number, cropRegion?: CropRegion): ReframeRect; // 9:16 crop, uniform scale to 1080x1920 (10.5)

export function validateEndCardConfig(urls: { repo: string; live: string }): { ok: true } | { ok: false; missing: ('repo' | 'live')[] }; // 11.2, 11.3

export function filterCopyList(generated: readonly string[], readmeNames: readonly string[]): string[]; // exact README names only (15.6)
```

### mix.ts / retry-budget.ts

```ts
export function instrumentDuckGainDb(voiceLufs: number, instrumentLufs: number, marginDb: number): number; // 8.3
export function loudnormFilterArgs(targetLufs: number, targetTpDb: number): string; // constant string, 8.5/10.6
export function buildCutList(startTimesMs: readonly number[], durationsMs: readonly number[], maxGapMs: number): number[]; // 8.6

export interface RetryStep { estimateBytes: (attempt: number) => number }
export function retryUntilUnderBudget(
  initialBytes: number,
  budgetBytes: number,
  steps: readonly RetryStep[],
  maxAttemptsPerStep: number,
): { ok: true; bytes: number } | { ok: false; bytes: number }; // 8.7/8.8, 10.7, 12.3/12.4, 13.4/13.5
```

`retryUntilUnderBudget` is the one generic bounded-retry function; the Assembler calls it three times with different `steps` (bitrate reduction for video, palette reduction for the thumbnail, `[reduceFps, reduceColours, reduceWidth]` in that order for GIFs) and different budgets (20 MB, 300 KB, 5 MB). On `ok: false`, `bytes` is the smallest size achieved. The Assembler keeps that smallest output in every case. For video, it reports the minimum achievable size and exits non-zero (8.8). For a GIF, it prints a warning with file name and size and continues without changing the exit code (13.5).

### media-checker.ts

```ts
export interface Measured { durationMs: number; widthPx: number; heightPx: number; fps: number; sizeBytes: number; lufs: number; truePeakDbtp: number; sampleRateHz: number }
export interface Limits { durationMs?: [number, number]; widthPx?: number; heightPx?: number; fps?: number; sizeBytes?: number; sizeSeverity?: 'error' | 'warning' /* default 'error'; 'warning' for GIFs (14.4) */; lufs?: [number, number]; truePeakDbtp?: number /* max, e.g. -1 */; sampleRateHz?: number }
export function checkOutput(name: string, measured: Measured, limits: Limits): { name: string; violations: string[]; warnings: string[] };
export function checkAllOutputs(outputs: readonly { name: string; measured: Measured; limits: Limits }[]): { ok: boolean; results: { name: string; violations: string[]; warnings: string[] }[] };
```

An over-budget size on an output whose limits set `sizeSeverity: 'warning'` (GIFs) goes to `warnings` and does not affect `ok`. Every other violation, including an over-budget size on any non-GIF output, goes to `violations` (14.4).

One consolidated checker function replaces five near-duplicate per-metric checks, driven by a limits table built from Requirement 14, the format requirements of Requirements 8/10/12/13, and `docs/media/README.md`'s Media_Budget.

## Data Models

- `docs/demo-story.json` → `StoryScript` (story-schema.ts).
- `assets-src/shots.json` → `ShotEntry[]` (shot-manifest.ts), written by `shot-runner.ts`, read by `assembler.ts` and `media-checker.ts`.
- `.demo-cache/<hash>.json` → `{ bytes: base64, sampleRate: number }` keyed by Script_Hash.
- `dist-media/cost-report.json` → `{ provider: string; characters: number; costUsd: number }[]`.

## Audio_Capture_Decision

**Decision: in-page `MediaStreamAudioDestinationNode` capture, driving `MediaRecorder`, installed by a Playwright `page.addInitScript` that wraps `window.AudioContext`.** `Engine.masterGain` is a public readonly `GainNode` in `src/lib/audio/engine.ts`, but the Engine instance is not exposed on `window`, so reaching it would need production code. Instead the init script (registered before page load, so it runs before any app script) wraps `window.AudioContext` so each created context also gets a `createMediaStreamDestination()`, and patches `AudioNode.prototype.connect` so any connection to `ctx.destination` is also connected to that capture destination. A `MediaRecorder` on that stream records the audio. Nothing is added to `src/`.

Metronome click: the click gain connects to `ctx.destination` directly, so this tap would capture it. The metronome click is not used in any demo shot, so the capture includes no click sound. The capture is therefore effectively the master chain output (`masterGain` to `ctx.destination`).

| Mechanism | How it would work | Cost | Determinism | Effect on production code |
|---|---|---|---|---|
| **In-page MediaStream destination via `addInitScript` (chosen)** | Playwright `page.addInitScript` (before page load) wraps `window.AudioContext` so each created context gets a `createMediaStreamDestination()`, and patches `AudioNode.prototype.connect` so any connection to `ctx.destination` is also connected to that capture destination. A `MediaRecorder` on that stream records the audio. The resulting WebM/Opus audio is decoded and re-encoded to 48 kHz WAV by `encodeWav` after capture. | Free. Runs inside the same headless browser Playwright already drives for Automated_Shots; no extra process. | High: captures the exact samples the real `AudioContext` produced in real time, in sync with the actions that produced the on-screen video, because it shares the same `ctx.currentTime` clock as the recorded shot. | None. The init script lives in `scripts/demo/audio-capture.ts` and is injected by Playwright only; there is no `window.__omubalaEngine`, no `DEMO_CAPTURE` flag and no new export in `src/`. Requirement 7.4 holds. |
| **OfflineAudioContext render** | Re-run the same Target/voice scheduling calls against a second, offline `OfflineAudioContext` with the same sample-accurate timings, then call `startRendering()` to get a buffer directly, bypassing real-time capture entirely. | Free, and potentially faster than real time since offline rendering is not clock-limited. | Perfectly deterministic sample-for-sample, but only deterministic **for the audio engine in isolation** — it requires a second scheduling pass that must exactly mirror the key-press timings Playwright drove into the live page, including the browser's real input-to-callback latency and any singer/response timers keyed off `performance.now()`. Keeping two schedulers in lockstep is itself a source of drift, and any divergence directly breaks the 50 ms audio/video alignment requirement (7.5). | Would require either duplicating `Engine`'s scheduling logic in the pipeline (duplication risk) or exporting an offline-rendering mode from `src/lib/audio/engine.ts` (an API surface added to production code purely to serve the demo pipeline, which Requirement 7.4 rules out). |
| **System audio capture** | Use OS-level loopback/virtual audio device capture (e.g. a virtual sound card, or ffmpeg's platform-specific audio-capture input) while Playwright drives the browser, recording whatever the OS mixer outputs. | Free in software cost, but requires author machine setup (install a virtual audio cable) and is not available out of the box in CI or on a fresh machine. | Low: captures whatever the OS is currently mixing, including notification sounds, other tabs or apps (violates 7.3's "SHALL NOT capture... other applications"), and is sensitive to system volume, muted-tab state and OS audio routing, none of which the pipeline controls. | None directly, but offers no way to isolate the app's audio from the rest of the OS session, so it cannot satisfy Requirement 7.3 reliably. |

The in-page MediaStream approach wins on all three dimensions the requirement asks about: it costs nothing beyond the browser Playwright already runs, it is deterministic because it shares the real page's audio clock with the recorded video, and it needs no change to shipped production code because the hook is injected by Playwright before page load and is test-only. OfflineAudioContext rendering is rejected because keeping an offline scheduling pass in lockstep with the live, Playwright-driven timeline is fragile and risks violating the 50 ms alignment requirement, and because achieving it cleanly would require adding demo-only surface area to `src/lib/audio/engine.ts`. System audio capture is rejected because it cannot isolate the app's own output from the rest of the OS session, violating the "only the app's Web Audio output" requirement, and because it needs machine-specific setup that would not be repeatable in CI for the Media_Checker stage.

## Error Handling

- Every stage's `main()` prints a specific, actionable message (Scene id, Shot id, measured value vs. limit) and calls `process.exit(1)`, matching the existing `check-budget.ts` pattern; pure functions return typed `{ ok: false; ... }` results rather than throwing, so tests can assert on the result shape instead of catching exceptions.
- `demo:all` runs stages as child processes in sequence and stops at the first non-zero exit code, printing the stage name (Requirement 15.2).
- Missing ffmpeg/Playwright binaries are detected before any work starts and produce an install instruction (Requirement 8.10).
- TTS provider errors fail the run unless `DEMO_TTS_FALLBACK=piper` is set, in which case the Piper_Fallback is tried for that Scene only (Requirement 3.8, 3.9).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Beat order and coverage

For any list of Scenes, `checkBeatOrder` accepts it if and only if the Scenes' beats appear in the exact sequence `BEAT_ORDER` with no beat skipped, inserted out of place, or repeated out of sequence; and `checkAllBeatsPresent` reports a beat as missing if and only if no Scene in the list has that beat.

**Validates: Requirements 1.1, 1.2**

### Property 2: Target duration sum guard

For any list of Scene target durations, `checkTargetDurationSum` reports success if and only if their sum is at most the configured maximum (175000 ms).

**Validates: Requirements 1.5**

### Property 3: Missing shot reference detection

For any set of Shot_Manifest ids and any list of Scenes, `findMissingShotRefs` returns exactly the Scenes whose `shotRef` is absent from the id set, and returns an empty list if and only if every Scene's `shotRef` is present in the id set.

**Validates: Requirements 1.6**

### Property 4: Vertical-eligible duration window

For any list of Scenes with resolved durations and eligibility flags, `checkVerticalEligibleSum` reports success if and only if the sum of the durations of the Scenes flagged eligible falls within [30000, 45000] ms.

**Validates: Requirements 1.7, 10.3**

### Property 5: Ground-rule phrase rules trigger exactly on matching text

For any voice-over or caption text, each Ground_Rules phrase rule (placeholder `[__]`, authenticity claims, user/revenue counts, consultant naming, traditional-dance description, disallowed brand names, music-bed/copyright references) reports a violation for that Scene if and only if the text contains a phrase matched by that rule, regardless of where in the text the phrase is embedded.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.9**

### Property 6: Required disclosures and clean-script exit

For any Story_Script, `lintDisclosures` reports a missing disclosure if and only if none of its Scenes' text contains that required disclosure phrase; and `lintStoryScript` returns an empty violation list if and only if no Scene triggers any rule from Property 5 and no disclosure is missing, in which case the linter exits with code 0.

**Validates: Requirements 2.1, 2.8, 2.10**

### Property 7: Script_Hash determinism and sensitivity

For any `(text, voiceId, rate, providerId)` tuple, computing the Script_Hash twice yields the same value; and for any two tuples that differ in exactly one of those four fields, the computed hashes differ.

**Validates: Requirements 3.4, 3.7, 3.10**

### Property 8: Cache hit avoids synthesis, cache miss synthesizes once and stores

For any Script_Hash already present in the TTS_Cache, `synthesizeScene` returns the cached result and makes no call to any TTS_Provider; for any Script_Hash absent from the cache, `synthesizeScene` calls the TTS_Provider exactly once, stores the returned result under that hash, and returns it.

**Validates: Requirements 3.5, 3.6**

### Property 9: Scene duration resolution

For any strictly positive voice-over duration and any target duration in milliseconds, `resolveSceneDurationMs` returns the larger of (voice-over duration + 300) and the target duration. For any voice-over duration that is zero, negative, NaN or unmeasured, `checkVoiceoverDuration` returns failure carrying the Scene id.

**Validates: Requirements 4.1, 4.2, 4.5**

### Property 10: Total duration guard reports the longest Scenes

For any list of resolved Scene durations, `checkTotalDuration` reports success if and only if their sum is at most 179000 ms; when it fails, the reported "longest" list contains exactly the three largest durations in descending order.

**Validates: Requirements 4.3**

### Property 11: Timeline start times are the cumulative sum of preceding durations

For any list of Scene durations, `computeStartTimes` returns a list where the first start time is 0 and every subsequent start time equals the previous start time plus the previous Scene's duration.

**Validates: Requirements 4.4**

### Property 12: Manual shot status reflects file presence, and release mode gates on completeness

For any Manual_Shot entry and any file-existence predicate, `resolveManualShotStatus` returns `'present'` if and only if the predicate returns true for that entry's path; and for any list of Shot entries, `checkReleaseReady` reports failure if and only if `isRelease` is true and at least one entry has status `'missing'`.

**Validates: Requirements 6.2, 6.4**

### Property 13: Audio/video offset check

For any key-press timestamp and detected audio-onset timestamp in milliseconds, `checkAudioVideoOffset` reports `ok: true` if and only if the absolute difference between them is at most the configured maximum (50 ms), and always reports the measured offset.

**Validates: Requirements 7.5**

### Property 14: Silence detection

For any PCM sample buffer, `detectSilence` reports silence if and only if every sample's amplitude is at or below the given dBFS threshold converted to linear amplitude.

**Validates: Requirements 7.7**

### Property 15: Mix gain keeps voice-over above instrument level by the configured margin

For any pair of measured voice-over and instrument loudness values, `instrumentDuckGainDb` returns a gain reduction such that applying it to the instrument level leaves the voice-over level at least the configured margin above the (reduced) instrument level.

**Validates: Requirements 8.3**

### Property 16: Cut list obeys the first-cut and maximum-gap bounds

For any resolved Scene timeline, `buildCutList` returns a sorted list of cut timestamps whose first element is at most 3000 ms, and where no gap between consecutive cuts (including the implicit bounds 0 and the total duration) exceeds the configured maximum (5000 ms).

**Validates: Requirements 8.6**

### Property 17: Bounded retry-until-under-budget terminates correctly

For any initial size over a budget, any ordered list of reduction steps, and any per-step size-estimate function, `retryUntilUnderBudget` returns success with a size at or under the budget as soon as some attempt's estimate is at or under budget, invokes the steps in the given order, and otherwise terminates after the configured maximum attempts with `ok: false` and the smallest size it achieved, never iterating beyond that bound.

**Validates: Requirements 8.7, 8.8, 10.7, 12.3, 12.4, 13.4, 13.5**

### Property 18: Caption line splitting obeys length and count limits and preserves content

For any non-empty voice-over text, `splitCaptionLines` returns chunks where every chunk has at most 2 lines and every line has at most 42 characters, and the words recovered by concatenating all chunks in order equal the words of the original text.

**Validates: Requirements 9.2**

### Property 19: Minimum caption cue duration

For any raw caption-span duration in milliseconds, `clampCueDurationMs` returns the larger of that duration and the configured minimum (1000 ms).

**Validates: Requirements 9.3**

### Property 20: Caption safe-area margin

For any frame height and output type, `safeAreaMarginPx` returns a margin in pixels that is at least 5 percent of the frame height for the Master_Video and at least 15 percent of the frame height for the Vertical_Cutdown.

**Validates: Requirements 9.4**

### Property 21: Caption contrast ratio meets the accessibility threshold

For any background colour in the caption renderer's defined palette, `contrastRatio` computed against the caption text colour is at least 4.5.

**Validates: Requirements 9.5**

### Property 22: SRT round trip

For any list of caption cues, formatting them to SRT text with `formatSrt` and parsing that text back with `parseSrt` yields a list of cues equal to the original, within millisecond rounding tolerance.

**Validates: Requirements 9.6**

### Property 23: Disclosure caption covers the full scene duration

For any Scene flagged as carrying a disclosure with a resolved voice-over duration, `disclosureCueSpan` returns a cue whose interval covers the full span from the start of the Scene to the end of its voice-over duration.

**Validates: Requirements 9.7, 10.8**

### Property 24: Vertical-eligible selection preserves order and starts/ends correctly

For any list of Scenes with eligibility flags, the Vertical_Cutdown scene selection equals exactly the eligible subset in original relative order; and when the hook and cta Scenes are both marked eligible, the selected list's first element has beat `hook` and its last element has beat `cta`.

**Validates: Requirements 10.1, 10.4**

### Property 25: 9:16 reframe preserves aspect ratio without stretching

For any source width and height and any optional crop region, the crop rectangle computed by `computeReframeRect` has a 9:16 aspect ratio, lies entirely within the source bounds, and is scaled uniformly (the same factor on both axes), so the output is exactly 1080x1920 with no stretching.

**Validates: Requirements 10.5**

### Property 26: Missing URL aborts end-card build

For any configuration object with repository and live-app URL fields set to arbitrary strings, the end-card validator reports failure if and only if at least one of the two fields is empty or whitespace-only.

**Validates: Requirements 11.2, 11.3**

### Property 27: Media_Checker flags exactly the metrics outside their limits

For any measured output and any limits table, `checkOutput` reports a violation for a metric if and only if that metric's measured value falls outside the bound defined for it in the limits table (including integrated loudness within -15 to -13 LUFS and true peak at most -1 dBTP), and `checkAllOutputs` reports overall success if and only if every output has zero violations. A size over a limit marked `sizeSeverity: 'warning'` is reported in `warnings` and does not count as a violation.

**Validates: Requirements 14.2, 14.3, 14.4, 14.5, 14.6, 14.7**

### Property 28: Pipeline orchestration stops at the first failing stage

For any ordered sequence of stage outcomes where at most one stage fails, the `demo:all` orchestrator runs stages in order up to and including the first failing stage, reports that stage's name, and never invokes any stage after it. The orchestrator result lists the stages that completed, and `cli.ts` prints a partial Cost_Report built from those stages before exiting non-zero (15.5).

**Validates: Requirements 15.2**

### Property 29: Cost report totals match recorded TTS usage

For any list of recorded TTS call events, each with a provider id and a character count, the cost report's total characters for a given provider equals the sum of the character counts of that provider's events, and the reported cost is 0 for any provider marked free-tier.

**Validates: Requirements 15.5**

### Property 30: Copy-to-docs/media filter matches the README's named list exactly

For any list of generated output filenames and the fixed list of names in `docs/media/README.md`, the copy step copies exactly the filenames that appear in that fixed list, and no others.

**Validates: Requirements 15.6**

## Testing Strategy

- **Unit tests** cover schema validation (`story-schema.ts` loader), the TTS provider-selection switch, credential non-leakage (a spy on fs/log calls across random env values), the exact-argument check that only Scene voice-over text reaches the provider, Automated_Shot definition shape, the i18n/doc label lookup used to derive action targets, Manual_Shot manifest listing and placeholder-card text, the `.gitignore` entries for `.demo-cache/` and `assets-src/manual/`, the WAV sample-rate constant, the capture hook's node-connection wiring (via a test double), the "no capture hook exported from `src/`" static scan, key-press timestamp recording, Manual_Shot own-audio selection, the ffmpeg-missing error path, the no-music-bed input-list check, the loudnorm filter-string constant, and the end-card duration constants. These are concrete examples and edge cases, not universal properties, so property-based testing is not used for them.
- **Property tests** (Vitest + fast-check, 100+ runs each, tagged `Feature: demo-video-automation, Property N: <title>`) implement the 30 properties above. All operate on the pure functions listed in Components and Interfaces; none require ffmpeg, Playwright or network access, satisfying Requirement 16.4 and 16.5.
- **Integration tests** (run manually or in a separate CI job with ffmpeg/Playwright available, not part of `npm run test`) cover: real shot recording against the Vite preview server and browser-storage clearing, the Kiro-tour shot's live test-count display, Manual_Shot frame-rate/size normalisation, Master_Video and Vertical_Cutdown encoding (codec, resolution, fps, audio codec via ffprobe), burned-in caption presence, GIF and thumbnail encoding and dimensions, and end-to-end Media_Checker runs against real build output.
- Test files sit next to their module: `scripts/demo/<module>.test.ts` for unit tests, `scripts/demo/<module>.pNN.test.ts` for property tests, matching the project's existing convention (`scripts/check-budget.p16.test.ts`).
