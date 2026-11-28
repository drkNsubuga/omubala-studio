# Implementation Plan: Demo Video Automation

## Overview

Implement the Demo_Pipeline as strict-TypeScript modules under `scripts/demo/`, run with `tsx`. Pure logic (schema checks, linting, hashing, timeline, captions, mix math, size and metric checks) is built and tested first with Vitest and fast-check. The I/O layers (TTS, Playwright MCP shot runner, ffmpeg assembler, ffprobe checker) wrap that logic thinly, and the CLI chains the five stages at the end. Tests sit next to their module as `<module>.test.ts` and `<module>.pNN.test.ts`. All pipeline packages are devDependencies only.

## Tasks

- [x] 1. Project setup and Story_Script schema
  - [x] 1.1 Set up pipeline scaffolding
    - Add pipeline-only packages (tsx, Playwright, and any WAV/SRT helpers) as `devDependencies` only
    - Create `scripts/demo/` and commit `.gitignore` entries for `.demo-cache/`, `dist-media/` and `assets-src/manual/` once as part of repository setup (the pipeline never adds or modifies them at run time)
    - Ensure strict TypeScript covers `scripts/demo/` and Vitest picks up its tests
    - _Requirements: 3.12, 6.6, 15.6, 16.1, 16.5, 16.6, 16.7_

  - [x] 1.2 Implement `story-schema.ts`
    - Define `StoryBeat`, `Scene`, `StoryScript`, `BEAT_ORDER` and `loadStoryScript` (throws on schema violation)
    - Implement `checkBeatOrder`, `checkAllBeatsPresent`, `checkTargetDurationSum` (max 175000 ms), `checkVerticalEligibleSum` (30000 to 45000 ms) and `findMissingShotRefs`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

  - [ ]* 1.3 Write property test for beat order and coverage
    - File: `scripts/demo/story-schema.p01.test.ts`
    - **Property 1: Beat order and coverage**
    - **Validates: Requirements 1.1, 1.2**

  - [ ]* 1.4 Write property test for target duration sum guard
    - File: `scripts/demo/story-schema.p02.test.ts`
    - **Property 2: Target duration sum guard**
    - **Validates: Requirements 1.5**

  - [ ]* 1.5 Write property test for missing shot reference detection
    - File: `scripts/demo/story-schema.p03.test.ts`
    - **Property 3: Missing shot reference detection**
    - **Validates: Requirements 1.6**

  - [ ]* 1.6 Write property test for vertical-eligible duration window
    - File: `scripts/demo/story-schema.p04.test.ts`
    - **Property 4: Vertical-eligible duration window**
    - **Validates: Requirements 1.7, 10.3**

- [x] 2. Script_Linter and Story_Script content
  - [x] 2.1 Implement `script-linter.ts`
    - Pure rule functions `(text) => Match | null` for: `[__]` placeholder, authenticity claims, user/adoption/revenue counts, consultant or institution naming, traditional-dance description, disallowed third-party products (allow Kiro, Devpost, Quaternius, web platform features), music bed and copyrighted recording or lyric references
    - Implement `lintScene`, `lintDisclosures` (names/tunings/drum values/garment shapes TBC, lesson TBC, not-a-traditional-dance, synthesised singers) and `lintStoryScript`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10_

  - [ ]* 2.2 Write property test for ground-rule phrase rules
    - File: `scripts/demo/script-linter.p05.test.ts`
    - **Property 5: Ground-rule phrase rules trigger exactly on matching text**
    - **Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.9**

  - [ ]* 2.3 Write property test for disclosures and clean-script result
    - File: `scripts/demo/script-linter.p06.test.ts`
    - **Property 6: Required disclosures and clean-script exit**
    - **Validates: Requirements 2.1, 2.8, 2.10**

  - [x] 2.4 Author `docs/demo-story.json`
    - Scenes in order hook, inspiration, problem, solution, how-it-works, kiro, cta, following `docs/demo-script.md` and the culture-and-ethics steering
    - Hook first visual change within 3 s; eligible Scenes total 30 to 45 s; target durations sum at most 175 s
    - Include all required TBC disclosures, `disclosure` flags, thumbnail timestamp on the hook Scene, and the cta Scene with repo URL, live URL and "Play your heritage."
    - Verify it passes `lintStoryScript` and the schema checks via a small loader script or test
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.7, 2.8, 11.1, 12.2_

- [x] 3. TTS provider, Script_Hash and cache
  - [x] 3.1 Implement `tts-provider.ts`
    - Define `TtsRequest`, `TtsResult`, `TtsProvider`
    - Implement one free-tier cloud provider (credentials from env only, never logged or written) and the optional Piper_Fallback (local binary)
    - Implement `selectProvider(env)` reading `DEMO_TTS_PROVIDER`, and fallback enablement via `DEMO_TTS_FALLBACK=piper`
    - _Requirements: 3.1, 3.2, 3.3, 3.9, 3.11_

  - [x] 3.2 Implement `tts-cache.ts`
    - `computeScriptHash` (SHA-256 over text, provider id, voice id, rate), `createFsTtsCache` writing to `.demo-cache/`
    - `synthesizeScene`: cache check, one provider call on a miss, Piper fallback on provider error when enabled, store result; error carries Scene id and provider message otherwise; send only `scene.voiceover` as text
    - _Requirements: 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12_

  - [ ]* 3.3 Write property test for Script_Hash
    - File: `scripts/demo/tts-cache.p07.test.ts`
    - **Property 7: Script_Hash determinism and sensitivity**
    - **Validates: Requirements 3.4, 3.7, 3.10**

  - [ ]* 3.4 Write property test for cache hit and miss behaviour
    - File: `scripts/demo/tts-cache.p08.test.ts`
    - **Property 8: Cache hit avoids synthesis, cache miss synthesizes once and stores**
    - **Validates: Requirements 3.5, 3.6**

  - [ ]* 3.5 Write unit tests for TTS selection and safety
    - File: `scripts/demo/tts-provider.test.ts`
    - Provider switch by `DEMO_TTS_PROVIDER`, credentials never appear in logs or files, only voice-over text reaches the provider, error without fallback fails and names the Scene, fallback used when enabled
    - _Requirements: 3.2, 3.3, 3.8, 3.9, 3.11_

- [x] 4. Timeline
  - [x] 4.1 Implement `timeline.ts`
    - `resolveSceneDurationMs`, `computeDurations`, `checkTotalDuration` (max 179000 ms, three longest Scenes on failure), `computeStartTimes`, `wavDurationMs`, `checkVoiceoverDuration` (fails with the Scene id when duration is 0, negative, NaN or unmeasured)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ]* 4.2 Write property test for Scene duration resolution
    - File: `scripts/demo/timeline.p09.test.ts`
    - **Property 9: Scene duration resolution**
    - **Validates: Requirements 4.1, 4.2, 4.5**

  - [ ]* 4.3 Write property test for total duration guard
    - File: `scripts/demo/timeline.p10.test.ts`
    - **Property 10: Total duration guard reports the longest Scenes**
    - **Validates: Requirements 4.3**

  - [ ]* 4.4 Write property test for timeline start times
    - File: `scripts/demo/timeline.p11.test.ts`
    - **Property 11: Timeline start times are the cumulative sum of preceding durations**
    - **Validates: Requirements 4.4**

- [x] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Shot manifest, audio capture and shot runner
  - [x] 6.1 Implement `shot-manifest.ts`
    - `ShotEntry` type, `resolveManualShotStatus`, `checkReleaseReady`
    - Manual_Shot entries with file name, expected duration and instructions, including `screenshot-stage-phone.png` and `banner.png`; "Shot pending" placeholder card text
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 13.7_

  - [ ]* 6.2 Write property test for manual shot status and release gating
    - File: `scripts/demo/shot-manifest.p12.test.ts`
    - **Property 12: Manual shot status reflects file presence, and release mode gates on completeness**
    - **Validates: Requirements 6.2, 6.4**

  - [x] 6.3 Implement `audio-capture.ts`
    - `installCaptureHook` returns a Playwright `page.addInitScript` source (runs before page load) that wraps `window.AudioContext` so each context gets a `createMediaStreamDestination()`, and patches `AudioNode.prototype.connect` so any connection to `ctx.destination` is also connected to that capture destination; a MediaRecorder on that stream records the audio
    - `encodeWav` (48000 Hz), `detectSilence`, `checkAudioVideoOffset` (max 50 ms)
    - No code added under `src/`: no `window.__omubalaEngine` and no `DEMO_CAPTURE` gating in production code
    - The metronome click connects to `ctx.destination` directly and would be captured; the click is not used in any demo shot
    - _Requirements: 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [ ]* 6.4 Write property test for audio/video offset check
    - File: `scripts/demo/audio-capture.p13.test.ts`
    - **Property 13: Audio/video offset check**
    - **Validates: Requirements 7.5**

  - [ ]* 6.5 Write property test for silence detection
    - File: `scripts/demo/audio-capture.p14.test.ts`
    - **Property 14: Silence detection**
    - **Validates: Requirements 7.7**

  - [x] 6.6 Implement shot definitions and `shot-runner.ts`
    - Shot definition files (viewport, start URL, ordered click/key/wait actions, output path) for hook, settings drawer, instrument switch, two-hand play, three-instrument limit, Learn mode, record and replay, reduced motion, About, and the Kiro tour (specs, steering, hooks, agents, real `npm run test` result)
    - Record at 30 fps against `dist/` or the Vite preview server, clear browser storage at start, 5 s action timeout reporting shot id and action index
    - Derive action target labels from `data/i18n.json` and `docs/demo-script.md`
    - Record key-press timestamps, run Audio_Capture, fail on silent WAV, write clip path, duration and status to `assets-src/shots.json`; prefer Manual_Shot audio when present
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 7.2, 7.5, 7.6, 7.7, 7.8, 13.6_

  - [ ]* 6.7 Write unit tests for shot definitions and capture wiring
    - File: `scripts/demo/shot-runner.test.ts`
    - Definition shape, label lookup detects a missing label, capture hook node wiring via test double, static check that `src/` exports no capture hook, key-press timestamps recorded
    - _Requirements: 5.1, 5.9, 7.4, 7.6_

- [x] 7. Caption builder
  - [x] 7.1 Implement `caption-builder.ts`
    - `splitCaptionLines` (max 42 chars, max 2 lines), `clampCueDurationMs` (min 1000 ms), `safeAreaMarginPx` (5% master, 15% vertical), `contrastRatio` with a caption palette meeting 4.5:1, `formatSrt`, `parseSrt`, `disclosureCueSpan`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [ ]* 7.2 Write property test for caption line splitting
    - File: `scripts/demo/caption-builder.p18.test.ts`
    - **Property 18: Caption line splitting obeys length and count limits and preserves content**
    - **Validates: Requirements 9.2**

  - [ ]* 7.3 Write property test for minimum cue duration
    - File: `scripts/demo/caption-builder.p19.test.ts`
    - **Property 19: Minimum caption cue duration**
    - **Validates: Requirements 9.3**

  - [ ]* 7.4 Write property test for safe-area margin
    - File: `scripts/demo/caption-builder.p20.test.ts`
    - **Property 20: Caption safe-area margin**
    - **Validates: Requirements 9.4**

  - [ ]* 7.5 Write property test for caption contrast ratio
    - File: `scripts/demo/caption-builder.p21.test.ts`
    - **Property 21: Caption contrast ratio meets the accessibility threshold**
    - **Validates: Requirements 9.5**

  - [ ]* 7.6 Write property test for SRT round trip
    - File: `scripts/demo/caption-builder.p22.test.ts`
    - **Property 22: SRT round trip**
    - **Validates: Requirements 9.6**

  - [ ]* 7.7 Write property test for disclosure caption span
    - File: `scripts/demo/caption-builder.p23.test.ts`
    - **Property 23: Disclosure caption covers the full scene duration**
    - **Validates: Requirements 9.7, 10.8**

- [x] 8. Mix math and bounded retry
  - [x] 8.1 Implement `mix.ts`
    - `instrumentDuckGainDb`, `loudnormFilterArgs` (-14 LUFS, -1 dBTP), `buildCutList` (first cut at most 3000 ms, gaps at most 5000 ms)
    - _Requirements: 8.3, 8.5, 8.6, 10.6_

  - [ ]* 8.2 Write property test for mix gain
    - File: `scripts/demo/mix.p15.test.ts`
    - **Property 15: Mix gain keeps voice-over above instrument level by the configured margin**
    - **Validates: Requirements 8.3**

  - [ ]* 8.3 Write property test for cut list bounds
    - File: `scripts/demo/mix.p16.test.ts`
    - **Property 16: Cut list obeys the first-cut and maximum-gap bounds**
    - **Validates: Requirements 8.6**

  - [x] 8.4 Implement `retry-budget.ts`
    - Generic `retryUntilUnderBudget` with ordered steps and a bounded attempt count; on failure it returns the smallest size achieved (GIF callers warn and continue, video callers exit non-zero)
    - _Requirements: 8.7, 8.8, 10.7, 12.3, 12.4, 13.4, 13.5_

  - [ ]* 8.5 Write property test for bounded retry
    - File: `scripts/demo/retry-budget.p17.test.ts`
    - **Property 17: Bounded retry-until-under-budget terminates correctly**
    - **Validates: Requirements 8.7, 8.8, 10.7, 12.3, 12.4, 13.4, 13.5**

- [x] 9. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Assembler
  - [x] 10.1 Implement pure planning helpers in `assembler-plan.ts`
    - Exports `selectVerticalScenes(scenes)`, `computeReframeRect(srcW, srcH, cropRegion)`, `validateEndCardConfig(urls)` and `filterCopyList(generated, readmeNames)`
    - Vertical_Cutdown scene selection (eligible subset in order, hook first, cta last), 9:16 reframe rectangle computation from the manifest crop region (9:16 aspect, within source bounds, uniform scale, output exactly 1080x1920 with no stretching), end-card URL validator reading one config value and `data/about.json`, end-card minimum durations (3 s master, 2 s vertical), and the copy filter limited to the file names in `docs/media/README.md`
    - _Requirements: 10.1, 10.4, 10.5, 11.2, 11.3, 11.4, 13.8, 15.6_

  - [ ]* 10.2 Write property test for vertical scene selection
    - File: `scripts/demo/assembler-plan.p24.test.ts`
    - **Property 24: Vertical-eligible selection preserves order and starts/ends correctly**
    - **Validates: Requirements 10.1, 10.4**

  - [ ]* 10.3 Write property test for 9:16 reframe
    - File: `scripts/demo/assembler-plan.p25.test.ts`
    - **Property 25: 9:16 reframe preserves aspect ratio without stretching**
    - **Validates: Requirements 10.5**

  - [ ]* 10.4 Write property test for missing URL validation
    - File: `scripts/demo/assembler-plan.p26.test.ts`
    - **Property 26: Missing URL aborts end-card build**
    - **Validates: Requirements 11.2, 11.3**

  - [x] 10.5 Implement `assembler.ts`
    - ffmpeg via child process with a clear install message when the binary is missing
    - Build Master_Video (1920x1080, 30 fps, H.264, AAC) and Vertical_Cutdown (1080x1920) from the timeline, mixing voice-over over Audio_Capture or Manual_Shot audio with no music bed, burning in captions and writing `.srt` beside each video, applying loudnorm, using cuts from `buildCutList`, normalising Manual_Shots (frame rate and size with padding), "Shot pending" placeholder cards, end card, and `--release` gating
    - Thumbnail (1280x720 from the hook timestamp, overlay "Omubala Studio" and "Eight Ugandan instruments. Offline.", under 300 KB), GIFs (hero at 720 px, infinite loop, durations per `docs/media/README.md`) and screenshots (1600x900 stage, 1000 px picker and about), all sized through `retryUntilUnderBudget`; a GIF still over 5 MB keeps its smallest result, prints a warning with file name and size, and does not change the exit code
    - Write to `dist-media/` and copy only the named files into `docs/media/`
    - _Requirements: 6.3, 6.4, 6.5, 7.8, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 9.1, 9.2, 9.3, 9.4, 9.6, 9.7, 10.2, 10.3, 10.5, 10.6, 10.7, 10.8, 11.1, 11.4, 12.1, 12.2, 12.3, 12.4, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.8, 15.6_

  - [ ]* 10.6 Write property test for copy filter
    - File: `scripts/demo/assembler-plan.p30.test.ts`
    - **Property 30: Copy-to-docs/media filter matches the README's named list exactly**
    - **Validates: Requirements 15.6**

- [x] 11. Media_Checker and cost report
  - [x] 11.1 Implement `media-checker.ts`
    - Pure `checkOutput` and `checkAllOutputs` driven by a limits table (durations, dimensions, fps, sample rate, -15 to -13 LUFS, true peak at most -1 dBTP, Media_Budget sizes; GIF size limits use `sizeSeverity: 'warning'`, so an over-budget GIF is a warning and all other over-budget outputs fail), plus an ffprobe/ffmpeg-driven `main()` printing a summary table
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7_

  - [ ]* 11.2 Write property test for Media_Checker limits
    - File: `scripts/demo/media-checker.p27.test.ts`
    - **Property 27: Media_Checker flags exactly the metrics outside their limits** (including true peak at most -1 dBTP)
    - **Validates: Requirements 14.2, 14.3, 14.4, 14.5, 14.6, 14.7**

  - [x] 11.3 Implement `cost-report.ts`
    - Aggregate TTS characters per provider, cost 0 for free-tier providers, print and write `dist-media/cost-report.json`
    - _Requirements: 15.4, 15.5_

  - [ ]* 11.4 Write property test for cost report totals
    - File: `scripts/demo/cost-report.p29.test.ts`
    - **Property 29: Cost report totals match recorded TTS usage**
    - **Validates: Requirements 15.5**

- [x] 12. CLI and wiring
  - [x] 12.1 Implement `cli.ts`
    - Entry points for `lint`, `tts`, `shots`, `build`, `check` and `all`
    - Pure `runStages` orchestrator that stops at the first failing stage, reports its name and returns the completed stages; `all` ends with the Cost_Report, and on a failed stage prints a partial Cost_Report covering the completed stages before exiting non-zero
    - Stages skip work and make no TTS call when inputs are unchanged
    - Exit non-zero with the Scene id and Shot id on missing shot references; no analytics, accounts or telemetry code
    - _Requirements: 1.6, 15.1, 15.2, 15.3, 15.5, 15.7_

  - [ ]* 12.2 Write property test for stage orchestration
    - File: `scripts/demo/cli.p28.test.ts`
    - **Property 28: Pipeline orchestration stops at the first failing stage**
    - **Validates: Requirements 15.2**

  - [x] 12.3 Add npm scripts
    - `demo:lint`, `demo:tts`, `demo:shots`, `demo:build`, `demo:check` and `demo:all` (runs them in that order) in `package.json`
    - Confirm `npm run test` passes without ffmpeg, Playwright or a TTS account
    - _Requirements: 15.1, 15.4, 16.5, 16.6_

  - [x] 12.4 Write `docs/demo-automation.md`
    - Document each npm script, required environment variables (`DEMO_TTS_PROVIDER`, `DEMO_TTS_FALLBACK`, credentials), the manual shots with instructions, and the Audio_Capture_Decision
    - _Requirements: 7.1, 16.8_

- [x] 13. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements for traceability.
- Property tests validate the 30 correctness properties in `design.md`, each with at least 100 fast-check runs and tagged `Feature: demo-video-automation, Property N: <title>`.
- Pure modules never touch the file system, network, browser or child processes, so `npm run test` needs no ffmpeg, Playwright or TTS account.
- Integration checks (real recording, ffmpeg encodes, ffprobe measurements) run through `npm run demo:all`, not `npm run test`.
- `assembler-plan.ts` is added to the design's module list to hold the pure Assembler logic so that `assembler.ts` stays a thin ffmpeg wrapper.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "6.1", "6.3", "7.1", "8.1", "8.4", "11.1", "11.3"] },
    { "id": 2, "tasks": ["1.3", "1.4", "1.5", "1.6", "2.1", "3.1", "4.1", "6.2", "6.4", "6.5", "7.2", "7.3", "7.4", "7.5", "7.6", "7.7", "8.2", "8.3", "8.5", "10.1", "11.2", "11.4"] },
    { "id": 3, "tasks": ["2.2", "2.3", "2.4", "3.2", "4.2", "4.3", "4.4", "6.6", "10.2", "10.3", "10.4", "10.6"] },
    { "id": 4, "tasks": ["3.3", "3.4", "3.5", "6.7", "10.5", "12.1"] },
    { "id": 5, "tasks": ["12.2", "12.3", "12.4"] }
  ]
}
```
