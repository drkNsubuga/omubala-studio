# Implementation Plan: Omubala Studio

## Overview

TypeScript (strict) + Svelte 5 + Vite PWA. Six Core_Instruments: drums, xylophone, flute, adungu, akogo, enkwanzi. Future_Instruments appear only as a list on the About screen. Build order: scaffold, Kiro merge, pure logic modules with their property tests, UI wiring, PWA/budget, deploy, docs. Keep code minimal: pure functions where the design specifies them, thin Svelte components, no extra dependencies beyond Svelte, Vite, vite-plugin-pwa, Vitest, fast-check, and a lazy 3D library for the Stage.

Conventions:
- Limits (voices, tolerance windows, budgets) come from `.kiro/steering/tech.md`. Export them as constants, do not redefine them elsewhere.
- Each property test lives in its own file next to its module, named `<module>.pNN.test.ts`, tagged `Feature: omuziki-studio, Property N: <title>`, `numRuns >= 100`.
- Do not overwrite the existing `.kiro/steering/tech.md` or `.kiro/specs/omuziki-studio/*`.

## Tasks

- [x] 1. Repository scaffold
  - [x] 1.1 Scaffold Svelte 5 + Vite + TypeScript project at the workspace root
    - Create `package.json`, `vite.config.ts`, `tsconfig.json` (`strict: true`), `index.html`, `src/main.ts`, `src/App.svelte` (empty shell)
    - Install `vite-plugin-pwa`, `vitest`, `fast-check`; add scripts `dev`, `build`, `test` (`vitest --run`), `check-budget`
    - Register `VitePWA` in `vite.config.ts` with defaults only (configured in 10.1)
    - Do not touch `.kiro/`
    - _Requirements: 6.2, 9.1_
  - [x] 1.2 Add LICENSE, .gitignore, and README
    - MIT `LICENSE` with the project owner as copyright holder
    - `.gitignore` for `node_modules`, `dist`, `*.log`, `.env*`; it MUST NOT list `.kiro`
    - Overwrite the root draft `README.md` (read it first and keep only verified content): what the app is, the six instruments, offline PWA, run/test/build commands, TBC data notice, link to `docs/`
    - _Requirements: 8.4, 9.1_

- [x] 2. Merge the Kiro pack into `.kiro/` and `docs/`
  - [x] 2.1 Merge steering files
    - Copy `product.md`, `structure.md`, `culture-and-ethics.md` from `omuziki-studio-kiro-pack/omuziki-studio-kiro-pack/.kiro/steering/` into `.kiro/steering/`
    - Edit them to match this spec: paths `src/lib/...`, Svelte 5 + Web Audio, no unverified cultural claims, TBC markers kept
    - Keep the existing `.kiro/steering/tech.md` unchanged (the pack's `tech.md` is superseded)
    - Do not copy the pack's `specs/virtual-studio` (superseded by `.kiro/specs/omuziki-studio`)
    - _Requirements: 8.4, 9.1, 9.3_
  - [x] 2.2 Create Kiro hooks
    - Add `.kiro/hooks/*.json` from the plan in the pack's `docs/kiro-hooks-and-workflow.md`, using paths that exist in this repo
    - Hooks: run property tests on save of `src/lib/**/*.ts`; validate `data/tunings.json` (including xylophone key count 8..49) and `data/lessons/*.json` on save and report TBC items; run build + `check-budget` on `package.json` change; check ARIA labels and `prefers-reduced-motion` on `.svelte` save
    - Only include hooks that run real commands in this repo
    - _Requirements: 9.3_
  - [x] 2.3 Create custom agent and MCP configuration
    - Add a custom agent file under `.kiro/agents/` (for example a cultural-data reviewer that checks TBC markers and flags unverified claims in `data/` and `docs/`)
    - Add `.kiro/settings/mcp.json` with the Devpost MCP server entry (use the server URL and auth method the Devpost MCP docs specify; no secrets in the file) and any docs MCP server actually in use
    - Check Kiro's powers list and record any applicable power in `docs/kiro-usage.md` later (13.2)
    - _Requirements: 9.3_
  - [x] 2.4 Move useful docs and remove duplicates
    - Move `docs/demo-script.md`, `devpost-submission-draft.md`, `kiro-hooks-and-workflow.md`, `submission-checklist.md` from the pack into root `docs/`; merge the root `demo-script.md` into them
    - Read root `notes.md` and move its ideas into `docs/` before deleting it: Future_Instrument ideas (endongo, endingidi, ennanga, sekitulege, ensaasi/endege, agwara/amakondeere) and stretch ideas go into `docs/future-work.md`, any other useful notes into the matching doc; keep unverified claims marked TBC
    - Delete the `omuziki-studio-kiro-pack/` folder entirely
    - Delete superseded root drafts: `design.md`, `requirements.md`, `tasks.md`, `demo-script.md`, `notes.md` (keep root `README.md`). `notes.md` MUST stay deleted afterwards and MUST NOT be recreated by any later task
    - Confirm `.kiro/specs/omuziki-studio`, `.kiro/steering`, and `docs/` exist and `notes.md` is gone
    - Run only after 2.1, 2.2, 2.3 have copied what they need
    - _Requirements: 8.5, 9.1, 9.2_

- [x] 3. Instrument catalog, i18n, keymap
  - [x] 3.1 Create data files and `src/lib/instruments.ts`
    - `data/tunings.json` per the design: 3 drums, xylophone, flute, adungu, akogo, enkwanzi; all `status: "TBC"`. The shipped file MUST be valid: the xylophone entry has between 8 and 49 keys (use placeholder pitches marked TBC, not the one-key sample in the design), and adungu, akogo, and enkwanzi each have at least one key
    - Six lesson files in `data/lessons/`: `drum.json`, `xylophone.json`, `flute.json`, `adungu.json`, `akogo.json`, `enkwanzi.json` (short, each `status: "TBC"`, each event naming a Target id that exists in the catalog)
    - Implement `Target` (zones `centre|edge|key|hole|string|tine|pipe`), `TuningEntry`, `XYLOPHONE_MIN_KEYS = 8`, `XYLOPHONE_MAX_KEYS = 49` (values from `steering/tech.md`), `tbcInstrumentIds`, and `FUTURE_INSTRUMENTS` (exactly endongo, endingidi, ennanga, sekitulege, ensaasi/endege, agwara/amakondeere; no Targets or Stage for them)
    - Implement `TuningError` (`{ instrumentId, keyCount, reason }`) and `loadTargets(tuning): { targets: Target[]; errors: TuningError[] }` as a pure function that never throws: 3 drums with centre and edge zones, xylophone keys, flute holes, adungu strings, akogo tines, and enkwanzi pipes from the tuning, with unique `key` and non-empty `label` per Target. If the xylophone key count is outside 8..49 it omits the xylophone Targets, adds one `{ instrumentId: 'xylophone', keyCount, reason }` entry to `errors` (`reason` names the instrument identifier and the count), still returns the other five instruments' Targets, and applies no substitute xylophone tuning
    - Instrument display names: drums "engoma" and "engalabi", xylophone "amadinda" and "embaire", flute "endere", adungu, akogo, enkwanzi, each marked TBC
    - Import tunings as JSON so edits apply after rebuild without source changes
    - _Requirements: 2.1, 2.2, 2.3, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.12, 2.13, 2.14, 4.2, 7.2, 8.5_
  - [x]* 3.2 Write property test for accessible labels
    - **Property 18: Every Target has a non-empty accessible label**
    - Generate valid `TuningEntry[]` covering all six Core_Instruments
    - **Validates: Requirements 7.2**
  - [x]* 3.3 Write property test for pitched instruments reflecting Tuning_Data
    - **Property 5: Pitched instruments reflect Tuning_Data**
    - Cover xylophone (8..49 keys), adungu, akogo, and enkwanzi: `loadTargets(...).targets` has exactly `n` Targets for the instrument and `freqHz` values match in order
    - **Validates: Requirements 2.2, 2.6, 2.8, 2.9, 2.10**
  - [x]* 3.4 Write property test for TBC badge set
    - **Property 6: TBC badge set matches TBC status**
    - **Validates: Requirements 2.5, 8.1**
  - [x]* 3.5 Write property test for Fallback/3D Target parity
    - **Property 3: Fallback and 3D Stage share the same Targets**
    - Compare the Target ids passed to the Fallback_View and the Stage via the shared selection function used in `App.svelte` (9.7), and assert both equal the ids in `loadTargets(tuning).targets`
    - **Validates: Requirements 1.5**
  - [x] 3.6 Implement `src/lib/i18n.ts` and dictionary
    - `t(dict, locale, key)` with fallback to `en`; `data/i18n.json` with `en` and `lg` labels for the six instruments and UI, `lg` strings marked TBC
    - _Requirements: 7.1_
  - [x]* 3.7 Write property test for i18n
    - **Property 17: Every dictionary key resolves to a non-empty string**
    - **Validates: Requirements 7.1**
  - [x] 3.8 Implement `src/lib/keymap.ts`
    - `buildKeymap(targets)` returns key to targetId; reports collisions instead of dropping a Target
    - _Requirements: 7.3_
  - [x]* 3.9 Write property test for keymap
    - **Property 19: Keymap covers every Target with no collisions**
    - **Validates: Requirements 7.3**
  - [x]* 3.10 Write property test for xylophone key count validation
    - **Property 20: Xylophone key count is validated against 8..49**
    - Generator includes boundaries 0, 7, 8, 49, 50 plus arbitrary integers; assert no throw; if 8..49, `errors` has no xylophone entry; otherwise `errors` has exactly one entry with `instrumentId: 'xylophone'`, `keyCount` equal to k, and `reason` containing both
    - **Validates: Requirements 2.7**
  - [x]* 3.11 Write property test for Future_Instruments never being Targets
    - **Property 21: Future instruments never become Targets**
    - No Target `instrumentId` from `loadTargets` belongs to a Future_Instrument, and `FUTURE_INSTRUMENTS` has exactly the six names
    - **Validates: Requirements 8.5**
  - [x]* 3.12 Write unit test for shipped data files
    - Shipped `data/tunings.json` loads with `loadTargets` returning empty `errors`, xylophone key count within 8..49, all six Core_Instruments present, every entry `status: "TBC"`, and the display names from Requirements 2.12 and 2.13 present
    - _Requirements: 2.1, 2.3, 2.7, 2.12, 2.13_
  - [x]* 3.13 Write property test for invalid xylophone leaving other instruments playable
    - **Property 22: Invalid xylophone leaves other instruments playable**
    - Generate otherwise valid `TuningEntry[]` with a xylophone key count outside 8..49 (include 0, 7, 50 and arbitrary integers); assert `targets` has no `instrumentId: 'xylophone'` Target, equals the `targets` from the same entries with the xylophone entry removed (the other five instruments), and contains no Target derived from a substitute xylophone tuning
    - **Validates: Requirements 2.14**

- [x] 4. Device tier and view mode
  - [x] 4.1 Implement `src/lib/view-mode.ts`
    - `classifyTier` and `chooseViewMode` using the tier rules from `steering/tech.md`
    - Small helper that reads `navigator.hardwareConcurrency`, `deviceMemory`, and a WebGL2 probe
    - _Requirements: 1.5, 1.6_
  - [x]* 4.2 Write property test for view mode
    - **Property 4: Device tier determines view mode**
    - **Validates: Requirements 1.6**

- [x] 5. Sound engine
  - [x] 5.1 Implement `src/lib/audio/voice-pool.ts`
    - `MAX_VOICES = 16`, `Voice`, `VoicePool.trigger` (evict oldest by `startedAt` with ~15 ms release fade), `activeVoices`
    - _Requirements: 1.2, 1.3, 3.4_
  - [x]* 5.2 Write property test for tap to voice
    - **Property 1: Tap produces a matching voice**
    - **Validates: Requirements 1.2**
  - [x]* 5.3 Write property test for simultaneous touches
    - **Property 2: Simultaneous touches each get a voice**
    - **Validates: Requirements 1.3**
  - [x]* 5.4 Write property test for voice limit and eviction
    - **Property 9: Voice pool never exceeds the max, and evicts the oldest**
    - **Validates: Requirements 3.4**
  - [x] 5.5 Implement synths in `src/lib/audio/synth/`
    - `drum.ts`: `drumParams('centre'|'edge')` with distinct `noiseMix`/`filterHz`
    - `xylophone.ts`: decaying partials at `freqHz`
    - `pluck.ts`: one shared plucked-string synth (short noise burst into a decaying oscillator/filter) parameterized by `freqHz` and a per-instrument decay/brightness preset; used by adungu strings and akogo tines; voices decay on their own, not gated
    - `held-pipe.ts`: one shared held-pipe synth (breathy oscillator with a gain gate) parameterized by `freqHz` and a per-instrument breath-noise preset; used by flute holes and enkwanzi pipes; gain stays open until `stop()`, no timer
    - Each returns a `Voice` factory; no audio files downloaded
    - _Requirements: 2.4, 2.8, 2.9, 2.10, 2.11, 3.1, 3.3_
  - [x]* 5.6 Write property test for drum timbre
    - **Property 8: Centre and edge produce different timbre parameters**
    - **Validates: Requirements 3.3**
  - [x]* 5.7 Write property test for held notes
    - **Property 7: Held notes stay open while held**
    - Cover both held-pipe instruments (flute and enkwanzi) using a fake `Voice` and fake clock, no real `AudioContext`
    - **Validates: Requirements 2.4, 2.11**
  - [x] 5.8 Implement `src/lib/audio/audio-state.ts` and `src/lib/audio/engine.ts`
    - `nextAudioState` reducer; engine owns the `AudioContext`, master gain, `playTarget(id, pos?)`, `releaseTarget(id)`, `resume()` on first gesture, and exposes state for the "Tap to start" prompt
    - `playTarget` picks the synth by instrument: drums to `drum.ts`, xylophone to `xylophone.ts`, adungu and akogo to `pluck.ts`, flute and enkwanzi to `held-pipe.ts`
    - _Requirements: 3.1, 3.2, 3.5_
  - [x]* 5.9 Write property test for audio resume
    - **Property 10: Audio context resumes only on a gesture while suspended**
    - **Validates: Requirements 3.5**

- [x] 6. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Learn mode logic
  - [x] 7.1 Implement `src/lib/lessons/lesson-engine.ts`
    - `parseLesson`, `classifyHit` with `PERFECT_MS = 60`, `GOOD_MS = 150`, `summarize`
    - Minimal scheduler: given a lesson and a clock, yields upcoming events and matches a hit to the nearest event
    - _Requirements: 4.1, 4.3, 4.4, 4.5, 4.6_
  - [x]* 7.2 Write property test for lesson round trip
    - **Property 11: Lesson parsing round-trips well-formed input**
    - **Validates: Requirements 4.1**
  - [x]* 7.3 Write property test for malformed lessons
    - **Property 12: Malformed lesson files are reported, never thrown**
    - **Validates: Requirements 4.6**
  - [x]* 7.4 Write property test for hit classification
    - **Property 13: Hit classification is a monotonic function of timing error**
    - **Validates: Requirements 4.4**
  - [x]* 7.5 Write property test for score summary
    - **Property 14: Score summary totals equal the number of graded hits**
    - **Validates: Requirements 4.5**
  - [x]* 7.6 Write unit test for shipped lessons
    - Exactly 6 lessons, one each for drum, xylophone, flute, adungu, akogo, and enkwanzi; all parse OK, all `status: "TBC"`, and every event `targetId` exists in the catalog from `loadTargets`
    - _Requirements: 4.2_

- [x] 8. Recorder
  - [x] 8.1 Implement `src/lib/recorder.ts`
    - `MediaRecorder` over a `MediaStreamAudioDestinationNode` connected from the engine master gain; start/stop returns a `Blob` kept in memory
    - `pickShareAction(supportsShareFiles)`; share via `navigator.share({ files })` or download via `<a download>`
    - No network calls
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [x]* 8.2 Write property test for share decision
    - **Property 15: Share action decision is total and matches capability**
    - **Validates: Requirements 5.3, 5.4**
  - [x]* 8.3 Write code-audit test for no network access
    - Test that scans `src/lib/**` for `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` outside the service worker and fails if found; also fails if any audio file is imported or referenced
    - _Requirements: 3.1, 5.5, 8.3_

- [x] 9. UI
  - [x] 9.1 Theme, reduced motion, and "Tap to start" prompt
    - `src/app.css` dark Kiroween palette with glow classes and a static-presentation variant (colour change only, no animation, no glow pulse); `TapToStart.svelte` shown while the audio state is `suspended`
    - `src/lib/motion.ts`: `PresentationConfig` (`mode`, `animation`, `glowPulse`, `feedback`), pure `presentationFor(reducedMotion)` (true gives `{ mode: 'static', animation: false, glowPulse: false, feedback: 'colour-change' }`, false gives `mode: 'animated'` with glow feedback), and `watchReducedMotion(onChange)` that reads `matchMedia('(prefers-reduced-motion: reduce)')` at load, calls `onChange` with the initial value, subscribes to the query's `change` event, and returns an unsubscribe function
    - _Requirements: 3.5, 7.4, 7.5, 7.6, 7.7_
  - [x] 9.2 Fallback_View component
    - `src/lib/views/FallbackView.svelte` renders 2D Targets from `Target[]` for all six instruments (drum zones, keys, holes, strings, tines, pipes) with `aria-label`, pointer down/up (multi-touch via pointer events), and keyboard via `buildKeymap`
    - Held Targets (flute holes, enkwanzi pipes) call `releaseTarget` on pointer/key release
    - Takes `Target[]` from `loadTargets(...).targets` (xylophone Targets are absent when the xylophone was rejected; the picker handles that in 9.7)
    - Takes the `PresentationConfig` from `presentationFor`: in the static presentation, hit feedback is a colour change with no motion and no glow pulse
    - _Requirements: 1.2, 1.3, 1.5, 2.11, 7.2, 7.3, 7.7_
  - [x] 9.3 Stage (3D) component, lazy-loaded
    - `src/lib/views/Stage3D.svelte` renders the same `Target[]` procedurally with a small 3D library, loaded with dynamic `import()` after the 2D shell paints; Target animation on hit; instrument switch without page reload; renders all six instruments
    - Receives `Target[]` from `loadTargets(...).targets`; rejected instruments are handled by the caller (9.7)
    - Takes the `PresentationConfig` from `presentationFor`: in the static presentation, no Target animation and no glow pulse, hit feedback is a colour change
    - Keep the lazy chunk under the Budget in `steering/tech.md`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.11, 7.7_
  - [x] 9.4 Learn mode UI
    - `src/lib/views/Learn.svelte`: loads the six lessons via `parseLesson`, skips malformed ones and shows an error naming the file, highlights upcoming Targets on a metronome pulse with progress, grades hits with `classifyHit`, shows `summarize` result and a retry button
    - Takes `Target[]` from `loadTargets(...).targets`; when `errors` contains the xylophone, its lesson is shown as unavailable with the error `reason`, and the other five lessons stay playable
    - _Requirements: 2.7, 2.14, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
  - [x] 9.5 Record controls
    - `src/lib/views/RecordBar.svelte`: start/stop, then play, share, download actions using `Recorder` and `pickShareAction`
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 9.6 About screen
    - `src/lib/views/About.svelte`: credits the tradition, "tuning under review" badge per `tbcInstrumentIds`, TBC data list, a "Future work" list rendered from `FUTURE_INSTRUMENTS` (text only, no buttons or links to a Stage), consultant name shown only when a confirmed consultant is set in `data/about.json`, privacy note (no personal data, audio stays on device)
    - _Requirements: 2.5, 8.1, 8.2, 8.3, 8.5_
  - [x] 9.7 Wire everything in `src/App.svelte`
    - Mode switch `play | learn | about`, instrument picker offering exactly the six Core_Instruments (drums, xylophone, flute, adungu, akogo, enkwanzi) and none of the Future_Instruments, locale switch, `chooseViewMode` selecting Stage3D or FallbackView from the same `loadTargets(...).targets`, engine hooked to Target events, RecordBar and TapToStart mounted
    - Handle `loadTargets(...).errors`: the app keeps running and the other five instruments stay playable; the xylophone entry in the picker is disabled and shows the error `reason`; no substitute xylophone tuning is applied and neither the Stage nor the Fallback_View is offered for it
    - Learn mode (9.4) uses the same `loadTargets` result and the same disabled-xylophone handling
    - Store the reduced-motion value in a rune fed by `watchReducedMotion` (unsubscribe on teardown), derive the config with `presentationFor`, and pass it to FallbackView, Stage3D, and the glow classes so a setting change applies without reload
    - _Requirements: 1.1, 1.4, 1.5, 1.6, 2.7, 2.14, 3.5, 7.1, 7.6, 7.7, 8.5_
  - [x]* 9.8 Write unit tests for UI facts
    - About shows the consultant name when set and none when unset; About lists all six Future_Instruments as future work; the instrument picker has exactly six entries and no Future_Instrument; when `loadTargets` returns a xylophone error, `App` still starts, the picker shows the xylophone disabled with the error `reason`, and the other five instruments are enabled; `watchReducedMotion` reports the initial `matchMedia` value at load and reports a new value on a mocked `change` event without reload; drum count is at least 3, flute has hole Targets, adungu has string Targets, akogo has tine Targets, and enkwanzi has pipe Targets
    - _Requirements: 2.1, 2.3, 2.7, 2.8, 2.9, 2.10, 2.14, 7.4, 7.6, 8.2, 8.5_
  - [x]* 9.9 Write property test for reduced motion presentation
    - **Property 23: Reduced motion yields the static presentation**
    - `presentationFor(true)` returns `mode: 'static'`, `animation: false`, `glowPulse: false`, `feedback: 'colour-change'`; `presentationFor(false)` returns `mode: 'animated'`
    - **Validates: Requirements 7.4, 7.7**

- [x] 10. PWA and budget
  - [x] 10.1 Configure `vite-plugin-pwa`
    - Manifest (name, icons, `display: standalone`, theme colour), service worker precache of the app shell and the lazy 3D chunk, offline-first, generate minimal icons
    - _Requirements: 6.1, 6.2_
  - [x] 10.2 Implement `scripts/check-budget.ts`
    - Export `checkBudget(sizes, limits)`; CLI reads gzip sizes from the Vite build output, applies limits from `steering/tech.md` (shell JS 150 KB, 3D chunk 250 KB, precache 5 MB), prints the offending bundle and size, exits 1 on failure
    - _Requirements: 6.3_
  - [x]* 10.3 Write property test for budget check
    - **Property 16: Budget check fails exactly on an exceeded limit**
    - **Validates: Requirements 6.3**
  - [x]* 10.4 Write unit test for PWA manifest
    - Built or configured manifest has name, icons, and `display: standalone`
    - _Requirements: 6.2_

- [x] 11. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Deploy
  - [x] 12.1 GitHub Pages workflow
    - `.github/workflows/deploy.yml`: install, `npm run test`, `npm run build`, `npm run check-budget`, upload `dist`, deploy to Pages
    - Read the base path from an env var in `vite.config.ts` so project-page URLs work
    - _Requirements: 6.3_
  - [x] 12.2 Netlify config
    - `netlify.toml` with build command, publish dir `dist`, and SPA fallback
    - _Requirements: 6.1_

- [x] 13. Docs deliverables
  - [x] 13.1 Devpost submission text in `docs/devpost-submission.md`
    - Replaces `docs/devpost-submission-draft.md`. Include project summary, Resurrection category, what it does, how it was built, challenges, what is TBC, repo and live URL placeholders. Use Devpost MCP `get_submission_requirements` to match required fields.
    - _Requirements: 8.4, 9.5_
  - [x] 13.2 Kiro usage write-up in `docs/kiro-usage.md`
    - Cover only usage that actually happened: spec-driven workflow, steering files, hooks (name each), property tests (list bugs actually found), custom agent, MCP servers incl. Devpost (state what it was used for), any power actually used, and spec vs vibe comparison only if both were done
    - Mark anything not done as "not used"
    - _Requirements: 8.4, 9.3_
  - [x] 13.3 Demo video script in `docs/demo-script.md`
    - About 3 minutes: shot list covering play, learn, record/share, offline, Kiro `.kiro/` tour; no unverified claims
    - _Requirements: 9.4_
  - [x] 13.4 Blog post draft in `docs/blog-post.md`
    - _Requirements: 8.4, 9.4_
  - [x] 13.5 Social media posts in `docs/social-posts.md`
    - Short posts for X/LinkedIn/WhatsApp with hashtags and the live link placeholder
    - _Requirements: 9.4_
  - [x] 13.6 Submission checklist in `docs/submission-checklist.md`
    - State the deadline `2026-12-04T22:00:00Z` (2:00 PM PT), confirmed through Devpost `get_key_dates`; checklist: public repo, MIT license visible, `.kiro` committed and not ignored, live URL, demo video, Devpost text, bonus items (blog, social), final `submit_project`
    - _Requirements: 9.1, 9.5_
  - [x] 13.7 Performance record in `docs/performance.md`
    - Table for first paint, instrument switch time, input-to-sound latency, offline check, bundle sizes vs Budget; values left as "not yet measured" until measured on the Reference_Device
    - _Requirements: 1.1, 1.4, 3.2, 6.1_

- [x] 14. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Iteration 2: Requirements 10 to 14

Implements the updated `design.md`: Requirements 10 to 14, amended 2.1, 3.3, 7.3, 7.7, amended Properties 8 and 19, new Properties 24 to 35. Tasks 1 to 14 above are unchanged. In this iteration no sub-task is optional: every task is required. Keep code minimal and reuse the existing modules (`picker.ts`, `keymap.ts`, `voice-pool.ts`, `engine.ts`, `check-budget.ts`).

- [x] 15. Drum modal synthesis and engalabi
  - [x] 15.1 Create `data/drums.json` and `src/lib/audio/drum-params.ts`
    - `data/drums.json`: Synthesis_Parameters for four drums (the three engoma ids and `drum-engalabi`), each entry with `status: "TBC"`, `fundamentalHz`, up to `MAX_PARTIALS = 6` partials (`ratio`, `amp`, `decaySec`), `zoneSlope` (`centre` < `edge`), rattle grain settings; engalabi has a higher `fundamentalHz`, more high-mode energy at the edge, and a longer max `decaySec` than each engoma. Add `// TODO(cultural-review)` where the file is read. Proportions are an idealised membrane, not measurements
    - `drum-params.ts`: `DrumParams` type, `validateDrumParams(raw)` returning `{ ok: true, params }` or `{ ok: false, drumId, reason }` and never throwing, `loadDrumParams()` that drops and reports invalid entries, and `modeGains(params, zone)` replacing the old `drumParams(zone)`
    - _Requirements: 10.1, 10.2, 10.3, 10.5, 10.7, 10.8, 10.9_
  - [x] 15.2 Rewrite `src/lib/audio/synth/drum.ts`
    - Modal oscillator bank from `modeGains` with per-partial decay, plus a short noise attack and rattle grains; export a pure `rattleOffsets(grains, spreadSec)` returning exactly `grains` offsets in `[0, spreadSec]`
    - Remove the old `drumParams` export and use no audio files
    - _Requirements: 3.1, 3.3, 10.1, 10.2, 10.3, 10.4, 10.6_
  - [x] 15.3 Wire drum params into `src/lib/audio/engine.ts`
    - `playTarget` for any `drum-*` instrument looks up its `DrumParams` by instrument id (including `drum-engalabi`); an unknown or rejected drum plays nothing and does not throw
    - _Requirements: 2.1, 10.1, 10.9_
  - [x] 15.4 Add engalabi to tunings, instruments, i18n, lessons
    - Add a `drum-engalabi` entry to `data/tunings.json` (`status: "TBC"`, `// TODO(cultural-review)` where the data is read) so `loadTargets` returns four drums, each with one `centre` and one `edge` Target
    - Add the engalabi label to `data/i18n.json` (`en`, `lg` marked TBC); confirm `INSTRUMENT_DISPLAY_NAMES.drums` still lists engoma and engalabi
    - Check `data/lessons/drum.json` event `targetId`s still exist in the catalog; fix them if not
    - Update `src/lib/instruments.test.ts` (`drum-engalabi` in the id list, drum count 4) and the drum id set in `src/lib/picker.test.ts`
    - _Requirements: 2.1, 2.12, 2.13, 4.2_
  - [x] 15.5 Update `src/lib/audio/synth/drum.p08.test.ts` for amended Property 8
    - **Property 8: Centre and edge produce different mode weightings (amended)**
    - Generate valid `DrumParams` and assert `modeGains(params, 'centre')` differs from `modeGains(params, 'edge')`; drop the old `drumParams`, `noiseMix`, `filterHz` assertions
    - **Validates: Requirements 3.3, 10.2, 10.3**
  - [x] 15.6 Write property test in `src/lib/audio/drum-params.p25.test.ts`
    - **Property 25: Invalid Synthesis_Parameters entries are rejected, never thrown**
    - **Validates: Requirements 10.9**
  - [x] 15.7 Write property test in `src/lib/audio/synth/drum.p26.test.ts`
    - **Property 26: Rattle grain offsets stay within the spread window**
    - **Validates: Requirements 10.4**
  - [x] 15.8 Write property test in `src/lib/instruments.p24.test.ts`
    - **Property 24: Four drums, each with a centre and an edge zone**
    - **Validates: Requirements 2.1**
  - [x] 15.9 Write unit tests in `src/lib/audio/drum-params.test.ts`
    - Every shipped `data/drums.json` entry has `status: "TBC"`; the engalabi entry has a higher `fundamentalHz`, a higher high-mode energy share under `modeGains('edge')`, and a longer max `decaySec` than each engoma entry (fixed 4-entry fixture)
    - _Requirements: 10.5, 10.7_

- [x] 16. Two-hand keymap
  - [x] 16.1 Rewrite `src/lib/keymap.ts`
    - Add `assignHandKeys(groups, activeSetSize)`, `applyKeys(targets, assignment)`, `keyLabel(target)`; use physical `KeyboardEvent.code` over 4 rows x 10 keys split left and right; surplus Targets get no key and no label; delete `KEY_POOL`
    - Keep `buildKeymap` and `findKeymapCollisions`, now ignoring Targets without a key
    - _Requirements: 7.3, 11.1, 11.2, 11.3, 11.7, 12.4_
  - [x] 16.2 Stop assigning keys in `loadTargets`
    - In `src/lib/instruments.ts` make `Target.key` optional and remove key assignment and any `KEY_POOL` import; update `src/lib/instruments.arb.ts` and every existing test that read `t.key` or `KEY_POOL` to call `applyKeys` first
    - _Requirements: 7.3, 11.7_
  - [x] 16.3 Window-level key handler in `src/App.svelte`
    - On each Active_Set change call `assignHandKeys` and `applyKeys`; one `keydown`/`keyup` handler on `window` using `event.code`, ignoring `repeat`, calling the engine `playTarget` on press and `releaseTarget` on release for held Targets
    - _Requirements: 11.4, 11.5, 11.6_
  - [x] 16.4 Update `src/lib/keymap.p19.test.ts` for amended Property 19
    - **Property 19: Keymap covers every keyed Target with no collisions (amended)**
    - Generate Targets through `applyKeys`; Targets without a key are skipped, not collisions
    - **Validates: Requirements 7.3, 11.7**
  - [x] 16.5 Write property test in `src/lib/keymap.p27.test.ts`
    - **Property 27: Hand key assignment covers each group with no key reused**
    - **Validates: Requirements 11.1, 11.2, 11.7, 12.4**
  - [x] 16.6 Write unit tests in `src/lib/keymap.test.ts`
    - Pressing an assigned key calls `onPlay` with the mapped Target id, releasing it calls `onRelease` for held Targets; surplus Targets have no `keyLabel`
    - _Requirements: 11.4, 11.5, 11.7_

- [x] 17. Active_Set
  - [x] 17.1 Add `toggleActive` to `src/lib/picker.ts`
    - `MAX_ACTIVE = 3`; `toggleActive(set, id)` returns `{ set, messageKey? }`, never goes below 1 or above 3, and reports `messageKey: 'picker.limit'` when a fourth id is refused
    - _Requirements: 12.1, 12.2_
  - [x] 17.2 Active_Set UI in `src/App.svelte` and picker
    - Replace the single selected instrument with an Active_Set rune (default one instrument); picker entries toggle membership; render the views for every active instrument; add `picker.limit` to `data/i18n.json` (`en`, `lg` TBC) and show it when `toggleActive` reports it
    - _Requirements: 12.1, 12.2, 12.3, 12.6_
  - [x] 17.3 Write property test in `src/lib/picker.p28.test.ts`
    - **Property 28: Active_Set size stays within 1 and 3**
    - **Validates: Requirements 12.1, 12.2**
  - [x] 17.4 Update existing picker tests for the Active_Set
    - Fix `src/lib/picker.test.ts` and `src/lib/picker.p03.test.ts` where they assume one selected instrument; add a unit test that the default Active_Set has one instrument and that a disabled xylophone cannot be toggled on
    - _Requirements: 2.14, 12.1_

- [x] 18. Groove_Analyzer and Background_Singers
  - [x] 18.1 Add a `max` constructor parameter to `VoicePool` in `src/lib/audio/voice-pool.ts`
    - Default stays `MAX_VOICES = 16`; export `SINGER_BUDGET = 2`
    - _Requirements: 3.4, 12.5, 13.8_
  - [x] 18.2 Create `src/lib/groove.ts`
    - `GROOVE_WINDOW_MS = 4000`, `IDLE_MS = 3000`, `BPM_MIN`, `BPM_MAX`; `analyzeGroove(hits, now)` returning `{ bpm, energy, isDrumGroove, idle }` from hits in `(now - 4000, now]` only, `energy` in `[0, 1]`; `scheduleResponse(groove, lastHitT)` returning a plan strictly inside `(lastHitT, lastHitT + 60000 / bpm)` or `null`
    - _Requirements: 13.1, 13.3, 13.5_
  - [x] 18.3 Create `src/lib/audio/synth/singers.ts`
    - Formant voice built from oscillators and filters (no samples, no lyrics), played through its own `VoicePool(SINGER_BUDGET)`, connected to `masterGain` so the Recorder captures it
    - _Requirements: 13.6, 13.8, 13.10, 13.11_
  - [x] 18.4 Engine hit log and response scheduling in `src/lib/audio/engine.ts`
    - Log every drum hit (touch and keyboard) with a timestamp, poll `analyzeGroove`, call `scheduleResponse` and trigger the singers only when the Singer toggle is on; stop singers when idle
    - _Requirements: 13.1, 13.5, 13.7, 13.10_
  - [x] 18.5 Background_Singers toggle and About text
    - Add a toggle in `src/App.svelte` defaulting to `true`; update `src/lib/views/About.svelte` / `data/about.json` and `data/i18n.json` so the About text says the singers and sounds are "synthesised"
    - _Requirements: 13.7, 13.11, 8.1_
  - [x] 18.6 Write property test in `src/lib/audio/voice-pool.p33.test.ts`
    - **Property 33: A capped voice pool never exceeds its own max**
    - **Validates: Requirements 13.8, 3.4, 12.5**
  - [x] 18.7 Write property test in `src/lib/groove.p29.test.ts`
    - **Property 29: Groove window excludes hits older than 4 seconds**
    - **Validates: Requirements 13.1**
  - [x] 18.8 Write property test in `src/lib/groove.p32.test.ts`
    - **Property 32: Singer response never overlaps drum hits and stays in the gap**
    - **Validates: Requirements 13.5**
  - [x] 18.9 Write unit tests in `src/lib/groove.test.ts`
    - The Singer toggle defaults to `true`; singers connect to `masterGain`
    - _Requirements: 13.7, 13.10_

- [x] 19. Ghost_Dancer
  - [x] 19.1 Create `src/lib/dancer.ts`
    - Pure functions: `dancerPose(phase, energy)`, `advancePhase(phase, bpm, dtMs)`, `dancerAlpha(msSinceHit)` with `FADE_START_MS` and `FADE_MS` (fully faded within 2 s of the last hit), `dancerFrame({ phase, energy, msSinceHit, reducedMotion })` returning `REST_POSE` and `brightness = energy * alpha` when reduced motion is on
    - Abstract glowing figure only: no costume, mask or ritual imagery
    - _Requirements: 13.2, 13.3, 13.4, 13.9, 7.7_
  - [x] 19.2 Create `src/lib/views/GhostDancer.svelte` and mount it in `src/App.svelte`
    - Canvas layer behind the Stage and Fallback_View (`pointer-events: none`, `aria-hidden`), driven by `analyzeGroove` and `dancerFrame`, using the motion mode from `presentationFor`
    - _Requirements: 13.2, 13.3, 13.9, 7.7_
  - [x] 19.3 Write property test in `src/lib/dancer.p30.test.ts`
    - **Property 30: Dance speed and amplitude follow tempo and energy**
    - **Validates: Requirements 13.2**
  - [x] 19.4 Write property test in `src/lib/dancer.p31.test.ts`
    - **Property 31: Ghost_Dancer fades out within 2 seconds of the last hit**
    - **Validates: Requirements 13.3**
  - [x] 19.5 Write property test in `src/lib/dancer.p34.test.ts`
    - **Property 34: Reduced motion freezes the dancer pose and tracks energy as brightness**
    - **Validates: Requirements 13.9, 7.7**

- [x] 20. three.js Stage
  - [x] 20.1 Install `three` and `@types/three`
    - Named imports only (no `import * as THREE`), so the bundler can drop unused code
    - _Requirements: 14.1, 6.3_
  - [x] 20.2 Create `src/lib/stage/layout.ts`
    - `layoutSlots(count)` for `count` in `1..3` returning non-overlapping slots (`x`, `scale`, `footprintWidth`)
    - _Requirements: 12.3, 12.6_
  - [x] 20.3 Create `src/lib/stage/textures.ts`
    - Procedural canvas textures (wood grain, skin, bamboo, string) generated at runtime; no image or model files
    - _Requirements: 14.2_
  - [x] 20.4 Create `src/lib/stage/builders/` (six builders plus `index.ts`)
    - One builder per instrument family (drums, xylophone, flute, adungu, akogo, enkwanzi), each returning a non-empty `Group`; every playable mesh carries `userData.targetId`
    - _Requirements: 14.2_
  - [x] 20.5 Create `src/lib/stage/scene.ts`
    - `createStage(canvas, options)`: one `DirectionalLight` with `castShadow` plus one `HemisphereLight`, `PCFSoftShadowMap`, pixel ratio capped at 1.5, render on demand, raycast from each pointer id to a Target, calling `onPlay(targetId)` on hit and `onRelease` on release; `dispose()` frees resources
    - _Requirements: 14.3, 14.4, 14.5, 6.3_
  - [x] 20.6 Rewrite `src/lib/views/Stage3D.svelte` and wire fallback in `src/App.svelte`
    - Lazy-load the stage modules with dynamic `import()`; render the active instruments with `layoutSlots`; Key_Label overlay from `keyLabel`; visually hidden buttons per Target for keyboard and screen reader access; on WebGL context loss or a `createStage` throw show the Fallback_View for the session
    - _Requirements: 11.3, 14.1, 14.7, 7.2_
  - [x] 20.7 Write property test in `src/lib/stage/layout.p35.test.ts`
    - **Property 35: Layout slots never overlap and cover every active instrument**
    - **Validates: Requirements 12.3, 12.6**
  - [x] 20.8 Write unit tests in `src/lib/stage/stage.test.ts`
    - Each builder returns a non-empty `Group` with `userData.targetId` on playable meshes; scene has one shadow-casting `DirectionalLight` and one `HemisphereLight`; a mocked raycast hit calls `onPlay` with the mesh's `targetId` and a miss calls nothing; several simultaneous pointer ids each play their own Target; `createStage` throwing falls back to the Fallback_View; no model or texture file imports under `src/lib/stage`
    - _Requirements: 14.2, 14.3, 14.4, 14.5, 14.7_

- [x] 21. Budget checker and build verification
  - [x] 21.1 Change `measureDist` in `scripts/check-budget.ts`
    - Sum all non-shell JS chunks (gzip) into one `STAGE` entry before calling `checkBudget`; limits still come from `steering/tech.md`
    - _Requirements: 6.3, 14.6_
  - [x] 21.2 Update `scripts/check-budget.p16.test.ts` and `scripts/vite-manifest.test.ts`
    - Add a case that several stage chunks are summed into one `STAGE` entry and fail only when the sum exceeds the limit
    - _Requirements: 6.3, 14.6_
  - [x] 21.3 Run `npm run test`, `npm run build`, `npm run check-budget`
    - Fix any failure; if the Budget is exceeded, trim three.js imports, not the limit; record the measured gzip sizes for the docs task
    - _Requirements: 6.3, 14.6_

- [x] 22. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 23. Docs update
  - [x] 23.1 Update `docs/performance.md`
    - Add the measured three.js chunk size from 21.3, the Active_Set change time row (12.3), and keep unmeasured device values as "not yet measured"
    - _Requirements: 12.3, 14.6_
  - [x] 23.2 Update `docs/kiro-usage.md`
    - Add this iteration (spec update, new properties 24 to 35, bugs actually found); mark anything not done as "not used"
    - _Requirements: 9.3_
  - [x] 23.3 Update `docs/devpost-submission.md`
    - Mention engalabi, modal drums, two-hand keys, multi-instrument play, groove spirits, three.js Stage; all instrument data stays marked TBC
    - _Requirements: 8.4, 9.5_
  - [x] 23.4 Update `docs/demo-script.md`
    - Add shots for the Active_Set, two-hand keys, Ghost_Dancer and singers; no unverified claims
    - _Requirements: 9.4_
  - [x] 23.5 Update `docs/instrument-notes.md`
    - List the sources for the drum parameters and state that the partial proportions in `data/drums.json` are TBC and idealised, pending cultural review
    - _Requirements: 8.1, 10.7, 10.8, 13.11_

- [x] 24. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Iteration 3: Requirements 15 to 18

Implements the updated `design.md`: Requirements 15 to 18 (realistic Quaternius dancers, asset pipeline, bigger instruments and playful UI, Devpost sync hook), amended 1.1, 6.1, 7.7, 13.2 to 13.4, 13.9, 14.2, 14.6, 14.9, amended Property 35, new Properties 36 to 47. Tasks 1 to 24 above are unchanged. In this iteration no sub-task is optional: every task is required. Tasks are grouped by file ownership: no two sub-tasks in the same wave of the dependency graph edit the same file.

Conventions for this iteration:
- Each property test lives in its own file `<module>.pNN.test.ts` next to its module, tagged `Feature: omuziki-studio, Property N: <title>`, `numRuns >= 100`.
- Limits (frame cap, spark cap, rates, separations) are exported constants in the module the design names; tests import them and do not re-derive values.
- Source packs are never committed: `assets-src/` is gitignored. Only `public/models/*` outputs are committed.
- `i18n.json` keys used by new components are listed in 32.1; components in task 31 reference those keys by name.

- [x] 25. Asset pipeline (owner of `package.json`, `.gitignore`, `scripts/*dancers*`, `data/dancers.json`, `public/models/*`, `vite.config.ts`, `scripts/check-budget.ts`, `.kiro/steering/tech.md`, `src/lib/stage/stage.test.ts`)
  - [x] 25.1 Add dev dependencies, scripts, and gitignore entry
    - `npm i -D @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp` (pin the installed versions); add scripts `fetch:dancers` and `build:dancers` to `package.json`
    - Add `assets-src/` to `.gitignore`; it MUST NOT list `public/models`
    - _Requirements: 16.1, 16.12_
  - [x] 25.2 Create `scripts/fetch-dancer-sources.ts` and fetch the Quaternius packs
    - Download the Quaternius "Universal Base Characters" (Standard, glTF, Godot/UE variant) and "Universal Animation Library" (`UAL1.glb`) files from the GitHub mirrors the project owner named into `assets-src/dancers/`; `design.md` refers to those mirrors but does not list the URLs, so read them from the project owner and keep them in one `SOURCES` constant at the top of the script (do not guess URLs; if they are not available, stop and ask)
    - Use Node's built-in `fetch`/`https` in the script (the `no-network` audit scans `src/lib` only); skip files that already exist; print each path and size; exit non-zero naming the URL on a failed download
    - Also copy the packs' licence files into `assets-src/dancers/` for 25.4
    - Run `npm run fetch:dancers` once
    - _Requirements: 16.1, 16.8, 16.12_
  - [x] 25.3 Create `scripts/build-dancers.ts`
    - Implement the steps of the design's "Asset pipeline" section with `@gltf-transform`: `NodeIO` with `ALL_EXTENSIONS` and meshopt decoder and encoder; characters (drop animations, remove accessory nodes from `data/dancers.json`, null normal, metallic-roughness, occlusion, and emissive textures, replace base colour with the configured dark-skin file, `prune`, `textureCompress` to webp with longer side at most 512 px, `dedup`, `meshopt`); animations (keep only the clips in the plan, rename to `out`, drop meshes, skins, materials, textures, `prune({ keepLeaves: true })`, `resample`, `meshopt`)
    - `--list` prints every clip name, node and mesh name, and texture file name of the sources and must work without `data/dancers.json`; `--jpeg` switches the texture target format
    - Failure exits with a message naming: the role with no source clip (16.13), the first character joint missing from the kept clips' targets (16.6), the largest file and total above `3 * 1024 * 1024` bytes (16.5), and a missing `public/models/LICENSE-quaternius.txt`
    - Import `validateDancerData` from `src/lib/stage/dancers.ts` (29.1) and exit non-zero with its `reason` when the table is invalid; print triangle count per character, clip names with durations, and sizes
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.13_
  - [x] 25.4 Create `data/dancers.json`, run the script, and commit the outputs
    - Run `npm run build:dancers -- --list`, fill `data/dancers.json` from the listing (`status: "TBC"`, 4 to 6 clips: one idle, one sway, 2 to 3 dance clips of different intensity, accessory lists for each character, `characterHeight`); clips are generic dance emotes and carry no cultural claim
    - Run `npm run build:dancers`; write `public/models/dancer-male.glb`, `dancer-female.glb`, `dancers-anims.glb` (combined at most 3 MB)
    - Create `public/models/LICENSE-quaternius.txt` from the source licence files plus an attribution header naming Quaternius and both packs
    - Record triangle counts, clip names, and sizes for the docs task
    - _Requirements: 16.2, 16.5, 16.8, 16.10_
  - [x] 25.5 Precache models in `vite.config.ts`
    - Add `glb` and `txt` to `workbox.globPatterns`; set `workbox.maximumFileSizeToCacheInBytes` to `3 * 1024 * 1024`; keep `manualChunks` unset so Stage code and three.js stay one lazy chunk
    - _Requirements: 16.10, 6.1_
  - [x] 25.6 Add the dancer-asset row to `scripts/check-budget.ts` and update `scripts/check-budget.p16.test.ts`
    - Export `DANCER_ASSETS = 'dancer-assets'`; `measureDist` sums raw bytes of `dist/models/*.glb`; `readLimits` reads the new tech.md row (25.7); `checkBudget` itself stays unchanged
    - Add cases to the existing Property 16 test: the dancer row fails exactly when the sum exceeds the limit and names `dancer-assets`
    - _Requirements: 16.5, 17.12, 6.3_
  - [x] 25.7 Add the new rows and frame-cap note to `.kiro/steering/tech.md`
    - Rows: Dancer assets (3 `.glb` files total) at most 3 MB; Stage frame time with dancers, median at most 16.7 ms; 95th percentile at most 33.3 ms (measured by hand, recorded in `docs/performance.md`)
    - Add the "Frame cap" note: 60 fps by default, 30 fps in battery saver, when the average over 60 frames exceeds 24 ms, or while groove energy is below 0.08; keep every existing row unchanged
    - _Requirements: 17.11, 17.12_
  - [x] 25.8 Rewrite the asset audit in `src/lib/stage/stage.test.ts`
    - Model references allowed only for `dancer-male.glb`, `dancer-female.glb`, `dancers-anims.glb`, as URL strings in `dancers.ts`; allowed `three/addons` specifiers only `loaders/GLTFLoader.js`, `libs/meshopt_decoder.module.js`, `utils/SkeletonUtils.js`, and only in `dancers.ts`; `public/models` holds exactly the three `.glb` files and `LICENSE-quaternius.txt`; every other model, image, or loader reference under `src/lib/stage` is rejected
    - Keep the other tests in the file unchanged
    - _Requirements: 16.11, 14.2_

- [x] 26. Settings model (owner of `src/lib/settings.ts` and its tests)
  - [x] 26.1 Create `src/lib/settings.ts`
    - `DancerMode`, `DancerWho`, `MotionPref`, `Settings`, `SETTINGS_KEY = 'omuziki.settings.v1'`, `DEFAULT_SETTINGS` (lead, both, singers true, system, en, saver false), `parseSettings` (try/catch, field-by-field validation, invalid or missing field takes its default, unknown fields dropped, never throws), `serialiseSettings`, `loadSettings`/`saveSettings` (wrap storage in try/catch; swallow errors), `effectiveReducedMotion(s, systemReduced)`
    - No personal data in the record
    - _Requirements: 15.2, 15.3, 15.4, 15.5, 17.7, 8.3_
  - [x] 26.2 Write unit tests in `src/lib/settings.test.ts`
    - Defaults; `null`, empty, and non-JSON input give defaults; one invalid field keeps the other valid fields; storage that throws on get or set does not throw; `effectiveReducedMotion` is true when the system flag or `motion === 'reduce'`, and `motion: 'system'` cannot switch off a true system flag
    - _Requirements: 15.5, 17.7_
  - [x] 26.3 Write property test in `src/lib/settings.p39.test.ts`
    - **Property 39: Settings round-trip and fall back to defaults**
    - **Validates: Requirements 15.3, 15.5**

- [x] 27. Framing, platform, and instrument size (owner of `src/lib/stage/frame.ts`, `layout.ts`, `builders/*`, and their tests)
  - [x] 27.1 Create `src/lib/stage/frame.ts`
    - Pure, no three.js: `V3`, `Box`, `CAMERA_FOV_DEG = 40`, `CAMERA_PITCH_DEG = 28`, `FRAME_FILL = 0.92`, `NEAR_CLEARANCE = 0.1`, `CameraFrame`, `fitCameraToBox` (closed form over the 8 corners, `limitedBy`, non-positive or non-finite aspect treated as 1), `projectToNdc`, `frustumHalfWidthAt`, `platformFor(box, margin = 0.25, backExtent = 0)` (margin at most 0.3, `y` from `-0.12` to `0`), and `hitAreaPx(projectedPx, pitchPx, minPx = 44)`
    - _Requirements: 17.1, 17.2, 17.3, 17.5_
  - [x] 27.2 Amend `src/lib/stage/layout.ts`
    - `BASE_FOOTPRINT = 1.2`, `SLOT_GAP = 0.15`, every slot `scale = 1`, `x_i = (i - (n - 1) / 2) * (BASE_FOOTPRINT + SLOT_GAP)`, `z` 0 for one and two instruments and `[0.25, 0, 0.25]` for three; replace the old table and its comment about 1.22
    - _Requirements: 12.3, 12.6, 17.1_
  - [x] 27.3 Scale instrument builders to fill their footprint
    - In `src/lib/stage/builders/common.ts` and `builders/*.ts`, make every builder's `fit()` fill `BASE_FOOTPRINT` width (no per-builder shrink), keeping `userData.targetId` on every playable mesh and each Group non-empty
    - _Requirements: 17.1, 14.2_
  - [x] 27.4 Write property test in `src/lib/stage/frame.p41.test.ts`
    - **Property 41: Camera frame keeps the whole box inside the frustum at the required fill**
    - **Validates: Requirements 17.1**
  - [x] 27.5 Write property test in `src/lib/stage/frame.p42.test.ts`
    - **Property 42: Camera frame recomputation is a pure function of its inputs**
    - **Validates: Requirements 17.2**
  - [x] 27.6 Write property test in `src/lib/stage/frame.p46.test.ts`
    - **Property 46: Touch hit area never shrinks below the minimum and never exceeds the neighbour pitch**
    - **Validates: Requirements 17.5**
  - [x] 27.7 Write unit tests in `src/lib/stage/frame.test.ts`
    - `platformFor` margin is at most 0.3 on every side, grows towards the back by `backExtent`, and has `y` from `-0.12` to `0`; `fitCameraToBox` reports `limitedBy: 'width'` for a portrait aspect and `'height'` for a wide aspect; a dense 24-key pitch below 44 px gives a hit width equal to the pitch
    - _Requirements: 17.1, 17.3, 17.5_
  - [x] 27.8 Update `src/lib/stage/layout.p35.test.ts` for amended Property 35
    - **Property 35: Layout slots never overlap (amended)**
    - For `count` in `1..3`: exactly `count` slots, centre distance between neighbours at least half the sum of the footprint widths plus `SLOT_GAP`, every `scale` equal to 1
    - **Validates: Requirements 12.3, 12.6, 17.3**

- [x] 28. Playful effects (owner of `src/lib/stage/fx.ts` and its tests)
  - [x] 28.1 Create `src/lib/stage/fx.ts`
    - Constants `MAX_SPARKS = 48`, `SPARK_LIFE_MS = 600`, `RIPPLE_MS = 450`, `BEAT_BASE = 0.5`, `BEAT_MAX = 1.8`, `JITTER_MS = 2`; `spawnSparks` (deterministic LCG from `seed`, adds none under reduced motion, total capped, oldest dropped), `stepSparks`, `sparkAlpha`, `rippleFrame`, `beatPulse`, `beatLightIntensity`
    - `frameCapFor(saver, slow, quiet)` returns 30 or 60, `isSlow(avgFrameMs)` is `avgFrameMs > 24`, `shouldRenderFrame(nowMs, lastMs, capFps)` as in the design
    - _Requirements: 17.8, 17.9, 17.10, 17.11, 15.18_
  - [x] 28.2 Write property test in `src/lib/stage/fx.p43.test.ts`
    - **Property 43: Spark count never exceeds the cap and every spark expires**
    - **Validates: Requirements 17.9**
  - [x] 28.3 Write property test in `src/lib/stage/fx.p44.test.ts`
    - **Property 44: Beat light intensity stays within bounds and is silenced by reduced motion or idle**
    - **Validates: Requirements 17.10, 17.8**
  - [x] 28.4 Write property test in `src/lib/stage/fx.p45.test.ts`
    - **Property 45: Frame cap only ever returns 30 or 60, and never 60 when capped**
    - **Validates: Requirements 17.11, 15.18**
  - [x] 28.5 Write unit tests in `src/lib/stage/fx.test.ts`
    - `rippleFrame` goes from scale 1 and alpha 1 to scale 2.2 and alpha 0 over `RIPPLE_MS`; `spawnSparks` with the same seed returns the same sparks; `shouldRenderFrame` returns true for a `null` last time and respects the jitter allowance; `isSlow` flips only above 24 ms
    - _Requirements: 17.9, 17.11_

- [x] 29. Realistic dancers (owner of `src/lib/stage/dancers.ts` and its tests)
  - [x] 29.1 Create `src/lib/stage/dancers.ts` with the pure functions
    - Constants from the design (`SWAY_ENERGY`, `HYSTERESIS`, `CROSSFADE_S`, `MIN_DWELL_MS`, `CLIP_BPM`, `RATE_MIN`, `RATE_MAX`, `DANCER_SEPARATION`, `DANCER_RADIUS`, `BACK_GAP`, `ROW_GAP`, `PREFERRED_SPACING`); `ClipRole`, `ClipInfo`, `pickClip`, `playbackRate`, `DancerSlot`, `dancerCount`, `placeDancers`, `validateDancerData` (4 to 6 clips, at least one idle and one step, 2 to 3 dance, unique `out` names, every intensity in `[0, 1]`); no `three` runtime import at module top level
    - _Requirements: 15.6, 15.7, 15.8, 15.9, 15.10, 16.2, 14.9_
  - [x] 29.2 Add the loader, rigs, and Spirit_Material to `src/lib/stage/dancers.ts`
    - `loadDancerAssets(baseUrl)` using dynamic `import()` of `GLTFLoader`, `MeshoptDecoder`, `SkeletonUtils` and three `loadAsync` calls for the three `.glb` URLs (no `fetch(` in `src/lib`); `createDancers(assets, clipTable)` returning `DancersHandle` (`group`, `setSettings`, `update`, `isVisible`, `dispose`) with `SkeletonUtils.clone` per slot, height scaled to `characterHeight`, one `AnimationMixer` per rig, per-dancer phase offsets, 250 ms clip re-pick after `MIN_DWELL_MS`, `crossFadeTo(next, CROSSFADE_S, false)`, `mixer.timeScale = playbackRate(bpm)`, `dancerFrame` for alpha and brightness, hide when alpha is 0, reduced-motion pose frozen on the idle clip with brightness following energy; `makeSpiritMaterial` with shared `uRimColor`, `uRimPower = 2.5`, `uGlow` and the `onBeforeCompile` fresnel patch that is skipped when the include token is missing; no shadows on dancers
    - _Requirements: 15.1, 15.7, 15.8, 15.9, 15.11, 15.12, 15.14, 15.16, 16.9_
  - [x] 29.3 Write property test in `src/lib/stage/dancers.p36.test.ts`
    - **Property 36: Clip choice tracks energy and quietness**
    - **Validates: Requirements 15.8, 15.10**
  - [x] 29.4 Write property test in `src/lib/stage/dancers.p37.test.ts`
    - **Property 37: Extra dancers take a different clip when one is available**
    - **Validates: Requirements 15.7**
  - [x] 29.5 Write property test in `src/lib/stage/dancers.p38.test.ts`
    - **Property 38: Playback rate stays within bounds and follows tempo**
    - **Validates: Requirements 15.9**
  - [x] 29.6 Write property test in `src/lib/stage/dancers.p40.test.ts`
    - **Property 40: Dancer placement matches the requested count, stays separated, and stays behind the instruments**
    - **Validates: Requirements 15.6, 15.7, 14.9**
  - [x] 29.7 Write unit tests in `src/lib/stage/dancers.test.ts`
    - Shipped `data/dancers.json` passes `validateDancerData` and has `status: "TBC"`; `validateDancerData` rejects each of: 3 or 7 clips, no idle, no step, 1 or 4 dance clips, duplicate `out`, intensity outside `[0, 1]`; `makeSpiritMaterial` is transparent with `depthWrite` true and survives a shader string lacking the include token; with a fake `GLTFLoader`, a rejected load surfaces as a rejected `loadDancerAssets` promise; `createDancers` with reduced motion never advances the mixer
    - _Requirements: 15.12, 15.14, 15.16, 16.2_
  - [x] 29.8 Create `src/lib/stage/garments.ts` and attach garments in `createDancers`
    - Pure `garmentSpec(sex)` (no `three` import) returning the garment parts: lathe profiles for the kanzu robe body and the gomesi bodice and skirt, sleeve and shoulder puff sizes, sash band, and one plain colour per part, with `status: 'TBC'` and a `// TODO(cultural-review)` comment; three-side `buildGarment(sex, skeleton, material)` creating meshes parented to bones found by name pattern (hips, spine, chest for body and skirt; upper-arm bones for sleeves and puffs), sized slightly larger than the body per bone and hiding fully covered body meshes, Spirit_Material applied, about 2000 triangles per garment, no model files downloaded; call it from `createDancers` per rig in `src/lib/stage/dancers.ts`; a missing bone makes `createDancers` skip that dancer and fire `onDancerFail`
    - _Requirements: 15.13_
  - [x] 29.9 Write property test in `src/lib/stage/garments.p48.test.ts`
    - **Property 48: Garment spec covers shoulders to ankles with plain colours**
    - **Validates: Requirements 15.13**

- [x] 30. Stage integration (owner of `src/lib/stage/scene.ts`, `src/lib/views/Stage3D.svelte`, `src/lib/stage/stage-scene.test.ts`)
  - [x] 30.1 Camera framing and platform in `scene.ts`
    - Delete `fovFor`; set the vertical field of view to `CAMERA_FOV_DEG`; after `setInstruments` and in `resize`, compute a `Box` from `Box3.setFromObject(root)` and apply `fitCameraToBox`; replace the 14 by 10 ground plane with a `BoxGeometry` platform from `platformFor` (dark material, `Fog`), with `backExtent = BACK_GAP + rows * ROW_GAP` while dancers are on and `0` otherwise; add invisible hit-proxy meshes sized with `hitAreaPx` for every playable mesh
    - _Requirements: 17.1, 17.2, 17.3, 17.5_
  - [x] 30.2 Hit effects in `scene.ts`
    - One 48-vertex `Points` object for sparks and a pool of 6 ripple rings driven by `stepSparks`, `rippleFrame`; emit on each Target hit; one non-shadow `PointLight` Beat_Light at `beatLightIntensity(beatPulse(...))`; under reduced motion create no spark or ripple and hold the Beat_Light at `BEAT_BASE`
    - _Requirements: 17.8, 17.9, 17.10_
  - [x] 30.3 Dancers in `scene.ts`
    - Add `setDancers`, `setGrooveSource`, and `onDancerFail` to the stage options and handle; load `loadDancerAssets` only after the Stage is active and the mode is not `off`; place dancers with `placeDancers` using the half-width from `frustumHalfWidthAt` at the first row; call `update` each rendered frame; on any load or decode failure call `onDancerFail` once and continue with instruments only; request no model file in Fallback_View, on the lowest tier, or while mode is `off`
    - _Requirements: 15.1, 15.3, 15.6, 15.16, 16.9, 14.9_
  - [x] 30.4 Render loop and frame cap in `scene.ts`
    - Continuous loop only while `dancers.isVisible()`, an effect is active, or a Beat_Light pulse runs; otherwise render on demand; cap by `frameCapFor(batterySaver, slow, quiet)` with `shouldRenderFrame` and the 60-frame `isSlow` average (once slow, stay at 30); reduced motion renders one frame per hit plus one `setTimeout` at `FADE_START_MS + FADE_MS`; `renderer.shadowMap.autoUpdate = false` with `needsUpdate` only on instrument rebuild or Target animation; add `setBatterySaver`; pixel ratio stays capped at 1.5
    - _Requirements: 15.14, 15.18, 17.11_
  - [x] 30.5 Forward the new props in `src/lib/views/Stage3D.svelte`
    - Accept `dancers`, `batterySaver`, `reducedMotion`, `grooveSource`, and `onDancerFail`; forward them to the stage handle; keep lazy `import()` and the existing fallback on `createStage` failure
    - _Requirements: 15.3, 15.16, 17.11_
  - [x] 30.6 Write tests in `src/lib/stage/stage-scene.test.ts`
    - With mocked three.js renderer: the Camera_Frame is recomputed on resize and on `setInstruments`; the platform margin is at most 0.3; a hit under normal motion adds sparks and under reduced motion adds none; the Beat_Light stays at `BEAT_BASE` when idle; a rejected dancer load calls `onDancerFail` once and leaves instruments playable; no dancer request is made while mode is `off`
    - _Requirements: 15.16, 16.9, 17.2, 17.3, 17.8, 17.9_

- [x] 31. Interface components and Silhouette_Dancer (owner of `src/lib/icons.ts`, `src/lib/views/InstrumentPicker.svelte`, `SettingsDrawer.svelte`, `GhostDancer.svelte`, `src/lib/dancer.ts`, and their tests)
  - [x] 31.1 Create `src/lib/icons.ts`
    - Six simple SVG path strings (drum, xylophone, flute, adungu, akogo, enkwanzi) exported as a record keyed by instrument family; abstract shapes only
    - _Requirements: 17.6_
  - [x] 31.2 Create `src/lib/views/InstrumentPicker.svelte`
    - Extract the picker from `App.svelte`: responsive grid of Instrument_Cards at least 72 by 72 CSS px, each with an inline icon, name with TBC mark, and English subtitle; keep `aria-pressed`, the disabled xylophone state with its reason, the `picker.limit` message, and the drum parameter note; no hover or press transition under reduced motion
    - _Requirements: 17.4, 17.6, 17.8, 2.14, 12.1, 12.2_
  - [x] 31.3 Create `src/lib/views/SettingsDrawer.svelte`
    - One 44 px gear button opens a `role="dialog"` labelled panel; closes on Escape, a second tap of the button, and a tap outside; focus moves in on open and back to the button on close; controls: dancer mode (Off, Lead pair, Full group), dancer choice (Both, Male, Female), Background_Singers, motion (System, Reduce), language (EN, LG), Battery saver, each at least 44 px; the slide animation is disabled under reduced motion
    - _Requirements: 17.4, 17.7, 17.8, 15.2, 15.3, 15.4_
  - [x] 31.4 Add `silhouetteShapes` to `src/lib/dancer.ts`
    - `silhouetteShapes(pose, w, h)` returns `{ x1, y1, x2, y2, width }[]` for torso (tapered), hip block, upper and lower arms and legs (width from 0.075 down to 0.05 of figure height), and a head as a zero-length shape with the head diameter; timing, groove, fade, and reduced-motion functions unchanged
    - _Requirements: 15.15_
  - [x] 31.5 Redraw `src/lib/views/GhostDancer.svelte` as the Silhouette_Dancer
    - Stroke each shape with `lineCap = 'round'` and its width in one filled colour with a soft `shadowBlur` glow and a faint radial gradient; no face, clothing, or symbols; size and position unchanged; shown only through the condition in 32.3
    - _Requirements: 15.15, 7.7_
  - [x] 31.6 Write property test in `src/lib/dancer.p47.test.ts`
    - **Property 47: Silhouette shapes cover every joint with a positive width**
    - **Validates: Requirements 15.15**
  - [x] 31.7 Write unit tests in `src/lib/views/views.test.ts`
    - The picker renders exactly six cards, each at least 72 by 72 CSS px with icon, name, and subtitle, and none for a Future_Instrument; `SettingsDrawer` opens, moves focus in, closes on Escape, second tap, and outside tap, and returns focus; changing each control calls its handler with the matching `Settings` value; the drawer and cards have no transition under reduced motion
    - _Requirements: 17.4, 17.6, 17.7, 17.8_

- [x] 32. App wiring, About credits, and strings (owner of `data/i18n.json`, `data/about.json`, `src/lib/views/About.svelte`, `src/lib/about.ts`, `src/lib/about.test.ts`, `src/App.svelte`)
  - [x] 32.1 Add strings to `data/i18n.json`
    - `en` and `lg` (Luganda marked TBC) keys for the settings drawer title and each control and option label, the gear button label, the Instrument_Card labels, battery saver, and dancer fallback notice; keep `i18n.p17` passing (every key resolves to a non-empty string)
    - _Requirements: 17.6, 17.7, 7.1_
  - [x] 32.2 Credit Quaternius in About
    - `data/about.json` gains a `credits` entry (`name: "Quaternius"`, both pack names, links, and a `licence` string copied from `public/models/LICENSE-quaternius.txt`); `About.svelte` renders the credit and links to `models/LICENSE-quaternius.txt`; the text calls the dancers generic animated figures that follow the player's rhythm, not a traditional dance; About lists the dancer garment shapes (kanzu shape for male, gomesi shape for female, with colours) as TBC pending cultural review; update `src/lib/about.ts` types if needed
    - _Requirements: 15.17, 8.1, 8.2_
  - [x] 32.3 Wire `src/App.svelte`
    - Replace the loose `locale` and `singers` state with one `settings` rune loaded by `loadSettings` and saved by an `$effect`; mount `InstrumentPicker` and `SettingsDrawer`; remove the loose Singers and EN/LG buttons from the header (Play, Learn, About stay); pass `settings.dancers`, `settings.batterySaver`, `effectiveReducedMotion(settings, systemReduced)`, and a `grooveSource` callback to `Stage3D`; apply `settings.singers` to the engine; set `dancerFailed` from `onDancerFail`; mount `GhostDancer` when `(viewMode === 'fallback' || dancerFailed) && settings.dancers.mode !== 'off'`
    - _Requirements: 15.2, 15.3, 15.4, 15.5, 15.16, 17.4, 17.7_
  - [x] 32.4 Update `src/lib/about.test.ts`
    - Add: the credits entry names Quaternius and both packs; `public/models/LICENSE-quaternius.txt` contains the `licence` string from `data/about.json`; the About text does not call the dance traditional
    - _Requirements: 15.17, 16.8_

- [x] 33. Devpost sync hook (owner of `.kiro/hooks/devpost-submission-sync.json` and its test)
  - [x] 33.1 Create `.kiro/hooks/devpost-submission-sync.json`
    - Follow the format of the existing hook files: `"version": "v1"` and a `hooks` array with `name`, `trigger`, `description`, and `action` of type `agent` with a shared `prompt`; three entries with triggers `PostFileSave`, `PostFileCreate`, `PostFileDelete`, each with `matcher` `(^|[\\/])(src|data|docs|\.kiro[\\/]specs)[\\/](?!.*devpost-submission\.md$)` (escaped for JSON)
    - Prompt steps from the design: stop if the file is `docs/devpost-submission.md`; run `git diff --stat` once and stop if only tests, formatting, or comments changed; call the Devpost MCP `get_submission_requirements` for `kiroween` and, if it fails, change nothing and report the failure; update only `docs/devpost-submission.md` with one row per form field (id, required flag, answer); leave country, age of majority, eligible jurisdiction, submitter type, organisation, employer, personal opinions, bonus-prize choices, and registration history as **USER MUST FILL**; state only repository-verified facts and mark the rest TBC; edit no other file
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6_
  - [x] 33.2 Write an example test in `scripts/devpost-hook.test.ts`
    - File is valid JSON in the same shape as the other hook files; has exactly the three triggers; every entry has an `agent` action whose prompt names `get_submission_requirements`, `docs/devpost-submission.md`, and **USER MUST FILL**; the matcher accepts `src/lib/x.ts`, `data/tunings.json`, `docs/future-work.md`, `.kiro/specs/a/tasks.md` and rejects `docs/devpost-submission.md`
    - _Requirements: 18.1, 18.3, 18.5, 18.6_

- [x] 34. Build, budget, and test checkpoint
  - [x] 34.1 Run `npm run test`, `npm run build`, `npm run check-budget`
    - Fix any failure at its source; if the 3D chunk is over 250 KB gzip, apply the design's fallbacks in order (drop shadow code, reduce material variants) and never raise the limit; if dancer assets exceed 3 MB, re-run `build:dancers` with a lower texture size; record gzip sizes of shell, `STAGE` sum, dancer assets, and precache total for the docs task
    - _Requirements: 6.3, 14.6, 16.5, 17.12_
  - [x] 34.2 Run `node scripts/check-a11y.mjs` and `node scripts/validate-data.mjs`
    - Fix any failure the new components or `data/dancers.json` cause; the `validate-data` script reports `data/dancers.json` as TBC
    - _Requirements: 7.2, 17.4, 8.1_

- [x] 35. Docs update
  - [x] 35.1 Update `docs/performance.md`
    - Add measured sizes from 34.1 (3D chunk, dancer assets, precache total) and the new rows: median and 95th-percentile frame time with dancers, battery-saver cap, dancer load time; leave device values as "not yet measured"; state the dense-instrument hit-area limit (hit width equals pitch when pitch is under 44 px)
    - _Requirements: 15.18, 17.5, 17.11, 17.12_
  - [x] 35.2 Update `docs/kiro-usage.md`
    - Add this iteration: spec update, Properties 36 to 47, the Devpost sync hook (name it and what it does), bugs actually found; mark anything not done as "not used"
    - _Requirements: 9.3, 18.1_
  - [x] 35.3 Update `docs/devpost-submission.md`
    - Mention realistic dancers with Quaternius CC0 credit, bigger instruments, settings drawer, hit effects; keep every personal or eligibility field as **USER MUST FILL**; all instrument data stays marked TBC
    - _Requirements: 8.4, 9.5, 18.3_
  - [x] 35.4 Update `docs/demo-script.md`
    - Add shots: dancers reacting to play, the settings drawer, instruments filling the screen, hit sparks; no unverified claims
    - _Requirements: 9.4_
  - [x] 35.5 Update `docs/instrument-notes.md`
    - Add the Quaternius credits (names, pack names, CC0 per the shipped licence text), state that dance clips are generic emotes and not traditional dances, record the one-time visual review of the dancers (no mask, cape, or emblem remains; garments cover shoulders to ankles), record the garment decision (code-built kanzu shape for male and gomesi shape for female dancers, shapes, colours, and names TBC pending cultural review), and keep `data/dancers.json` marked TBC
    - _Requirements: 15.13, 15.17, 16.8_

- [x] 36. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Iteration 4: Requirements 19 to 22

Implements the updated `design.md` section "Iteration 4": mobile layout (19), instrument size by aspect ratio (20), realistic adungu strings (21), Arrange mode (22); amended 1.2, 7.3, 11.4, 12.3, 12.6, 14.4, 14.5, 14.9, 17.1, 17.2, 17.3, 17.6; amended Properties 35 and 39; new Properties 49 to 59. Tasks 1 to 36 above are unchanged. In this iteration no sub-task is optional: every task is required. Tasks are grouped by file ownership: no two sub-tasks in the same wave of the dependency graph edit the same file.

Conventions for this iteration:
- Property tests live in their own file `<module>.pNN.test.ts` next to the module, tagged `Feature: omuziki-studio, Property N: <title>`, `numRuns >= 100`.
- Constants (`ARENA`, `MIN_GAP`, `ROTATE_STEP`, `STRING_RADIUS`, `SIZE_FLOOR`, `COMPACT_MAX_WIDTH`, and so on) are exported from the module the design names; tests import them and do not re-derive values.
- If Property 57 fails, tune the layout constants (`ROW_PITCH_Z`, `STAGGER_X`) and never lower `SIZE_FLOOR`.
- The Devpost sync hook keeps `docs/devpost-submission.md` current; no task edits that file.
- Every new control needs an accessible label from `data/i18n.json` and a 44 px touch area.

- [x] 37. Layout and arrange logic (owner of `src/lib/stage/layout.ts`, `src/lib/stage/arrange.ts`, `src/lib/ui/viewport.ts`, and their tests)
  - [x] 37.1 Amend `src/lib/stage/layout.ts`
    - Add `BASE_DEPTH = 0.5`, `ROW_PITCH_Z = 0.6`, `STAGGER_X = 0.15`, `DEFAULT_ASPECT = 1.6`, `SIZE_FLOOR` (portrait 1, 0.6, 0.5; landscape 1, 0.45, 0.27); `Slot` gains `rotY` (0) and `footprintDepth`; `layoutSlots(count, aspect = DEFAULT_ASPECT)` returns the Iteration 3 row for `aspect >= 1` and a front-to-back column with alternating `STAGGER_X` for `aspect < 1`; non-finite or non-positive aspect uses `DEFAULT_ASPECT`
    - Keep existing callers compiling (`layoutSlots(count)` still works)
    - _Requirements: 12.3, 12.6, 20.1, 20.3_
  - [x] 37.2 Create `src/lib/stage/arrange.ts`
    - Types `Placement`, `CameraView`, `Layout`; constants `ARENA`, `MIN_GAP`, `ROTATE_STEP`, `MOVE_STEP`, `YAW_MAX`, `PITCH_MIN`, `PITCH_MAX`, `ZOOM_MIN`, `ZOOM_MAX`, `DEFAULT_VIEW`, `DEFAULT_LAYOUT`
    - Functions `footprintHalf`, `normaliseDeg`, `clampToPlatform`, `separate`, `settle`, `applyTwist`, `snapRotation`, `orbitClamp`, `orbitPosition`, `gestureDelta`, `defaultPlacements`, `resolvePlacements`, `parseLayout`, `serialiseLayout`, `arrangeKeyAction`, `nextSelection` exactly as in the design; no three.js import; `parseLayout` and `settle` never throw
    - _Requirements: 20.4, 22.4, 22.5, 22.6, 22.9, 22.12, 22.13, 22.14, 22.15_
  - [x] 37.3 Create `src/lib/ui/viewport.ts` and `src/lib/ui/viewport.test.ts`
    - `COMPACT_MAX_WIDTH = 700`, `isCompact(widthPx)` (NaN and negative give false), `watchCompact(onChange)` over `matchMedia('(max-width: 699.98px)')` reporting the initial value, subscribing to `change`, returning an unsubscribe, and reporting `false` once when `matchMedia` is missing
    - Unit tests: `isCompact` at 699, 700, 699.9, `NaN`; `watchCompact` initial value and a mocked `change` event
    - _Requirements: 19.1, 19.8_
  - [x] 37.4 Update `src/lib/stage/layout.p35.test.ts` for the twice-amended Property 35
    - **Property 35: Layout slots never overlap (amended twice)**
    - Generate `count` 1..3 and aspect from 0.2 to 4 or omitted; assert count, scale 1, and the x or z separation rule; assert the `z` pitch `ROW_PITCH_Z` for aspect below 1
    - **Validates: Requirements 12.3, 12.6, 17.3, 20.1, 20.3**
  - [x] 37.5 Write property test in `src/lib/stage/layout.p57.test.ts`
    - **Property 57: Instruments keep at least the Size_Floor of their alone width**
    - Use the model boxes of the design with `fitCameraToBox` and `projectToNdc` from `frame.ts`; also assert `SIZE_FLOOR` values are not below the design table
    - **Validates: Requirements 20.2**
  - [x] 37.6 Write property test in `src/lib/stage/arrange.p49.test.ts`
    - **Property 49: clampToPlatform keeps the footprint inside the Arrange_Area**
    - **Validates: Requirements 22.4, 22.14**
  - [x] 37.7 Write property test in `src/lib/stage/arrange.p50.test.ts`
    - **Property 50: settle keeps instruments apart and inside the area**
    - **Validates: Requirements 22.4, 22.12**
  - [x] 37.8 Write property test in `src/lib/stage/arrange.p51.test.ts`
    - **Property 51: separate is idempotent and leaves separated input alone**
    - **Validates: Requirements 22.4**
  - [x] 37.9 Write property test in `src/lib/stage/arrange.p52.test.ts`
    - **Property 52: snapRotation returns multiples of the step**
    - **Validates: Requirements 22.6, 22.7**
  - [x] 37.10 Write property test in `src/lib/stage/arrange.p53.test.ts`
    - **Property 53: applyTwist adds the angle modulo a full turn**
    - **Validates: Requirements 22.6**
  - [x] 37.11 Write property test in `src/lib/stage/arrange.p54.test.ts`
    - **Property 54: orbitClamp bounds the view and orbitPosition respects the zoom**
    - **Validates: Requirements 22.5, 17.1**
  - [x] 37.12 Write property test in `src/lib/stage/arrange.p55.test.ts`
    - **Property 55: Layout round trip**
    - **Validates: Requirements 22.13, 22.15**
  - [x] 37.13 Write property test in `src/lib/stage/arrange.p56.test.ts`
    - **Property 56: parseLayout falls back to defaults per field and never throws**
    - **Validates: Requirements 22.14**
  - [x] 37.14 Write unit tests in `src/lib/stage/arrange.test.ts`
    - `arrangeKeyAction` maps arrows, `BracketLeft`/`BracketRight`, Tab, Shift+Tab, Escape, and returns `null` otherwise; `nextSelection` returns `'leave'` after the last and before the first; `gestureDelta` gives 90 degrees for a quarter turn and scale 2 for doubled distance and scale 1 for zero distance; `resolvePlacements` uses a saved entry and a default slot otherwise
    - _Requirements: 22.6, 22.9, 22.15_

- [x] 38. Settings layout field (owner of `src/lib/settings.ts` and its tests)
  - [x] 38.1 Add `layout` to `src/lib/settings.ts`
    - `Settings.layout: Layout`, `DEFAULT_SETTINGS.layout = DEFAULT_LAYOUT`, `parseSettings` calls `parseLayout(obj.layout)`; key stays `omuziki.settings.v1`; nothing else changes
    - _Requirements: 22.13, 22.14_
  - [x] 38.2 Update `src/lib/settings.test.ts`
    - A record without `layout` keeps every other valid field and gets the default layout; a saved layout survives `saveSettings` then `loadSettings` with a fake storage; an out-of-range stored position is clamped
    - _Requirements: 22.13, 22.14_
  - [x] 38.3 Update `src/lib/settings.p39.test.ts` for amended Property 39
    - **Property 39: Settings round-trip and fall back to defaults (amended)**
    - Add a `Layout` generator (in-range values) to the `Settings` generator
    - **Validates: Requirements 15.3, 15.5, 22.13, 22.14**

- [x] 39. Adungu strings (owner of `src/lib/stage/builders/adungu-spec.ts`, `adungu.ts`, their tests, and `src/lib/stage/stage.test.ts`)
  - [x] 39.1 Create `src/lib/stage/builders/adungu-spec.ts`
    - Constants `STRING_RADIUS`, `STRING_COLOR`, `STRING_ROUGHNESS`, `STRING_VIB_MS`, `STRING_VIB_HZ`, `STRING_AMP`; pure `neckAt`, `stringSpec`, `stringOffset` as in the design; no three.js import; `// TODO(cultural-review)` on shapes and colour
    - _Requirements: 21.1, 21.2, 21.5, 21.6, 21.8_
  - [x] 39.2 Rewrite the neck and strings in `src/lib/stage/builders/adungu.ts`
    - One `TubeGeometry` neck along a `QuadraticBezierCurve3` (32 tubular, 8 radial segments, radius 0.03); a Tuning_Peg cylinder per string and one String_Holder bar (decorative); each string a thin `CylinderGeometry` from peg to holder with `stringSpec(i, n, s)` radius where `s` is the inner scale measured from the non-string parts before the strings are added, light colour, roughness 0.35, no texture, own emissive material, `userData.targetId`, and `userData.vibrate(ageMs, reduced)` that rewrites vertices from saved rest positions using `stringOffset`
    - Keep one string per adungu Target in Tuning_Data order and `fit(inner, 1.6)` at the end
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.7, 21.8_
  - [x] 39.3 Write property test in `src/lib/stage/builders/adungu-spec.p58.test.ts`
    - **Property 58: Adungu string specs are thin, attached peg to holder, and in order**
    - **Validates: Requirements 21.1, 21.2, 21.4**
  - [x] 39.4 Write property test in `src/lib/stage/builders/adungu-spec.p59.test.ts`
    - **Property 59: String vibration is bounded, pinned at the ends, and finishes**
    - **Validates: Requirements 21.5, 21.6**
  - [x] 39.5 Update `src/lib/stage/stage.test.ts` for the new adungu
    - Fix any assertion that assumed box strings; add: the adungu builder returns one playable mesh per string Target with a `TubeGeometry` neck and no `BoxGeometry` string, each string has `userData.vibrate`, and the string radius times the group's inner scale lies in `[0.004, 0.006]`
    - _Requirements: 21.1, 21.3, 21.4_

- [x] 40. Stage scene (owner of `src/lib/stage/scene.ts` and `src/lib/stage/stage-scene.test.ts`)
  - [x] 40.1 Placements, orbit camera, and layout API in `scene.ts`
    - `setInstruments` tags each group `userData.pickerId`, uses `resolvePlacements(ids, layout, aspect)` for position and `rotY`, and `resize` recomputes only the unsaved placements; `refit()` frames the arranged box then positions the camera with `orbitPosition` and the current view; add `StageOptions.onLayoutChange`, `setLayout`, `resetLayout`, `selected`; `setLayout` does not call `onLayoutChange`; `resetLayout` restores `DEFAULT_LAYOUT` and calls it; dancers re-placed on commit
    - _Requirements: 17.1, 17.2, 20.4, 20.5, 22.8, 22.11, 22.15, 22.18, 14.9_
  - [x] 40.2 Arrange input in `scene.ts`
    - `setArrangeMode(on)` (skips the PointerRouter, releases held Targets, shows a selection ring); one-pointer drag on an instrument moves it through `settle` (apply only when not `null`) with the grab offset on the floor plane; drag on empty space orbits (`orbitClamp`); two pointers feed `gestureDelta` to `applyTwist` for the selected instrument and to the zoom; wheel zooms; pointer up commits (snap rotation after a twist, `refit()`, `onLayoutChange`); orbit and zoom end call `onLayoutChange` without a refit; `rotateSelected`, `moveSelected`, `selectNext`; no easing under reduced motion
    - _Requirements: 14.4, 14.5, 22.2, 22.3, 22.4, 22.5, 22.6, 22.9, 22.10, 22.11, 22.12, 22.16_
  - [x] 40.3 String vibration in `scene.ts`
    - On a string Target hit with no reduced motion, start a vibration (`userData.vibrate` per frame until `STRING_VIB_MS`, then a final rest call); keep the render loop running while any vibration is active; drop a vibration whose callback throws
    - _Requirements: 21.5, 21.6_
  - [x] 40.4 Update `src/lib/stage/stage-scene.test.ts`
    - With the mocked renderer: a pointer on an instrument while arranging plays nothing and moves it, a drag on empty space changes only the camera view, entering Arrange releases a held Target, a committed move calls `onLayoutChange` once and refits, `resetLayout` restores defaults, a move that `settle` rejects keeps the old placement, a string hit starts a vibration and under reduced motion does not, `setLayout` does not call `onLayoutChange`
    - _Requirements: 21.5, 21.6, 22.2, 22.4, 22.5, 22.8, 22.11, 22.12_

- [x] 41. Interface (owner of `data/i18n.json`, `src/lib/views/InstrumentPicker.svelte`, `RecordBar.svelte`, `Stage3D.svelte`, `src/lib/views/views.test.ts`, `src/App.svelte`, `src/app.css`)
  - [x] 41.1 Add strings to `data/i18n.json`
    - `en` and `lg` (Luganda marked TBC) keys for: Arrange toggle, Reset layout, rotate left, rotate right, Selected instrument announcement, Arrange help, and the chip strip label; keep `i18n.p17` passing
    - _Requirements: 22.1, 22.7, 22.8, 22.10, 19.3_
  - [x] 41.2 Chips in `src/lib/views/InstrumentPicker.svelte`
    - New `compact` prop: when true render the horizontal chip strip (icon, short name, TBC abbr, no subtitle, 44 px minimum, scroll-snap) and one `role="status"` note line below that takes no height while empty; the wide card grid is unchanged
    - _Requirements: 19.3, 19.6, 19.7, 17.6, 17.8_
  - [x] 41.3 Compact record bar in `src/lib/views/RecordBar.svelte`
    - Four buttons in one non-wrapping row from 320 px, safe-area bottom padding, one-line ellipsised status with the full text in the live region
    - _Requirements: 19.5_
  - [x] 41.4 Arrange toolbar in `src/lib/views/Stage3D.svelte`
    - Props `arranging` (`$bindable`), `layout`, `onLayoutChange`; Arrange toggle, rotate left and right, Reset layout (44 px, labelled, overlay at the bottom of the Stage, no layout height), polite live region for the selected instrument; Stage region `role="group"` with `tabindex="0"` and a `keydown` handler using `arrangeKeyAction` and `selectNext`; forward to `setArrangeMode`, `setLayout`, `rotateSelected`, `moveSelected`, `resetLayout`; hidden Target buttons and Key_Labels ignore play while arranging
    - _Requirements: 22.1, 22.2, 22.7, 22.8, 22.9, 22.10, 22.16_
  - [x] 41.5 Update `src/lib/views/views.test.ts`
    - Chip picker renders six chips of at least 44 by 44 px with TBC marks and no English subtitle; the wide picker keeps the 72 px cards; the picker note line is hidden while empty; the Arrange toggle has `aria-pressed` and a label, the rotate and Reset buttons appear only while arranging and are at least 44 px, Escape turns Arrange off, Tab after the last instrument does not call `preventDefault`
    - _Requirements: 19.3, 19.7, 22.1, 22.7, 22.8, 22.9_
  - [x] 41.6 Compact layout in `src/App.svelte` and `src/app.css`
    - `compact` rune from `watchCompact`; class `compact` on `.app`; in Play mode and compact: `height: 100dvh; overflow: hidden`, column of header row, picker strip, Stage (`flex: 1 1 0; min-height: 0`), sticky record bar with safe-area padding; remove the Stage `min-height` rules for the compact case only; header row holds the title (shrinks, hidden below 360 px), Play, Learn, About, and the settings gear without wrapping; Learn and About keep page scroll; pass `compact` to the picker
    - _Requirements: 19.1, 19.2, 19.4, 19.5, 19.8, 19.9_
  - [x] 41.7 Arrange wiring in `src/App.svelte`
    - `arranging` rune bound to `Stage3D`; pass `settings.layout` and an `onLayoutChange` that writes `settings.layout`; the key router's `resolve` returns `undefined` and `learnPress` is not used while arranging; `router.releaseAll()` when arranging turns on; `arranging = false` when `mode !== 'play'` or the view falls back to 2D; keep Arrange on across an Active_Set change
    - _Requirements: 22.2, 22.3, 22.11, 22.17, 11.4, 7.3_

- [x] 42. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 43. Build, budget, and checks
  - [x] 43.1 Run `npm run test`, `npm run build`, `npm run check-budget`
    - Fix any failure at its source; if the 3D chunk is over 250 KB gzip apply the design fallbacks and never raise the limit; record gzip sizes for the docs task
    - _Requirements: 6.3, 14.6_
  - [x] 43.2 Run `node scripts/check-a11y.mjs` and `node scripts/validate-data.mjs`
    - Fix any failure from the new controls (labels, 44 px, reduced motion)
    - _Requirements: 7.2, 17.4, 22.7_

- [x] 44. Docs update
  - [x] 44.1 Update `docs/performance.md`
    - Add the sizes from 43.1, the no-scroll check at 465 x 850, 360 x 640, 320 x 568, the Size_Floor measured table, and the frame time rows for a string vibration and a drag; leave device values as "not yet measured"
    - _Requirements: 19.1, 20.2_
  - [x] 44.2 Update `docs/kiro-usage.md`
    - Add this iteration: spec update, Properties 49 to 59, the finding that the 70% size claim was not reachable and was replaced by the Size_Floor table, bugs actually found; mark anything not done as "not used"
    - _Requirements: 9.3_
  - [x] 44.3 Update `docs/demo-script.md`
    - Add shots: one-screen phone layout with the record bar, three instruments keeping their size, adungu string vibration, Arrange mode (move, twist, orbit, reset); no unverified claims
    - _Requirements: 9.4_
  - [x] 44.4 Update `docs/instrument-notes.md`
    - List the adungu string, peg, holder, and neck shapes and colours as TBC pending cultural review
    - _Requirements: 21.8_

- [x] 45. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Iteration 5: Requirements 23 to 25

Implements the updated `design.md` section "Iteration 5": performance recording with visual replay (23), transport (24), loop composer (25); amended 5.2, 5.5, 19.5; new Properties 60 to 76. Tasks 1 to 45 above are unchanged, with these dependencies: task 51 (App wiring) must run after 41.6 and 41.7 of Iteration 4, and tasks 50.2 to 50.4 must run after 41.3 (the compact `RecordBar.svelte`). In this iteration no sub-task is optional: every task is required. Tasks are grouped by file ownership: no two sub-tasks in the same wave of the dependency graph edit the same file.

Conventions for this iteration:
- Property tests live in their own file `<module>.pNN.test.ts` next to the module, tagged `Feature: omuziki-studio, Property N: <title>`, `numRuns >= 100`.
- Constants (`MAX_TAKES`, `MAX_LAYERS`, `TICK_MS`, `LOOKAHEAD_MS`, `BPM_MIN`, and so on) are exported from the module the design names; tests import them and do not re-derive values.
- `src/lib/recorder.ts`, `scene.ts`, and `Stage3D.svelte` are not edited in this iteration.
- No new module calls the network; no Take is written to storage; the only new storage key is `omuziki.loop.v1`.
- The Devpost sync hook keeps `docs/devpost-submission.md` current; no task edits that file.
- Every new control needs an accessible label from `data/i18n.json` and a 44 px touch area.
- Tempo and rhythm values are UI limits, not cultural claims; do not add any `TBC` tuning or rhythm data.

- [x] 46. Take and transport logic (owner of `src/lib/take.ts`, `src/lib/transport.ts`, and their tests)
  - [x] 46.1 Create `src/lib/take.ts`
    - `NoteType`, `NoteEvent`, `Take`, `MAX_TAKES = 5`, `MAX_TAKE_MS = 300000`, `MAX_TAKE_EVENTS = 4000`, `TakeDraft`, `beginDraft`, `recordEvent`, `isDraftFull`, `finishDraft`, `normaliseEvents`, `eventsBetween`, `pairNotes`, `addTake`, `neededPickers`, `planActivation` exactly as in the design; import `PickerId` and `MAX_ACTIVE` from `picker.ts`; no DOM or audio import; nothing throws
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5, 23.8, 23.9, 23.10_
  - [x] 46.2 Create `src/lib/transport.ts`
    - `TransportMode`, `TransportState`, `TransportAction`, `IDLE`, `transport(state, action, nowMs)`, `positionAt`, `SpaceInfo`, `spaceToggles`, `formatTakePosition`; `transport` is pure, never throws, and returns the same state object for an action that does not apply (pause or play while recording, pause while idle, `recordEnd` outside recording, `ended` outside playing); `record` accepts `fromMs` (default 0) from idle, playing, or paused
    - _Requirements: 24.1, 24.4, 24.5, 24.6, 24.7, 24.8, 24.9, 24.10, 24.11, 24.12, 24.13_
  - [x] 46.3 Write property test in `src/lib/take.p60.test.ts`
    - **Property 60: eventsBetween partitions a Take across consecutive windows**
    - **Validates: Requirements 23.6, 23.7, 25.13**
  - [x] 46.4 Write property test in `src/lib/take.p61.test.ts`
    - **Property 61: A finished draft has ordered, paired events and no stuck note**
    - **Validates: Requirements 23.1, 23.2, 23.3**
  - [x] 46.5 Write property test in `src/lib/take.p62.test.ts`
    - **Property 62: normaliseEvents yields ordered, paired events and is idempotent**
    - **Validates: Requirements 23.3, 25.8**
  - [x] 46.6 Write property test in `src/lib/take.p63.test.ts`
    - **Property 63: planActivation keeps the limit and restores to a known set**
    - **Validates: Requirements 23.8, 23.9, 23.10**
  - [x] 46.7 Write property test in `src/lib/transport.p64.test.ts`
    - **Property 64: Pause keeps the position and Play resumes from it**
    - **Validates: Requirements 24.6, 24.7**
  - [x] 46.8 Write property test in `src/lib/transport.p65.test.ts`
    - **Property 65: Stop resets, and the Transport stays valid under any action sequence**
    - **Validates: Requirements 24.1, 24.4, 24.5, 24.8, 24.9, 24.10**
  - [x] 46.9 Write unit tests in `src/lib/take.test.ts`
    - `addTake` keeps the newest five; the draft ignores events after `MAX_TAKE_EVENTS` and `isDraftFull` is true at `MAX_TAKE_MS`; a repeated `down` first closes the open note; `neededPickers` returns first-use order without duplicates and skips unknown Targets; `pairNotes` returns `upT: null` for an open note
    - _Requirements: 23.4, 23.5, 23.8_
  - [x] 46.10 Write unit tests in `src/lib/transport.test.ts`
    - `spaceToggles` is true for a plain Space on the body in Play mode and false for a `button` target, an `input`, a `role="tab"` target, an editable element, Ctrl, Alt, Meta, a repeat, Learn mode, About mode, `arranging`, and `recording`; `formatTakePosition(7000, 12000)` is `0:07 / 0:12` and clamps a position above the duration; `record` with `fromMs = -2400` starts at `-2400`; `ended` and `stop` give idle at 0
    - _Requirements: 24.4, 24.11, 24.13_

- [x] 47. Looper logic and loop store (owner of `src/lib/looper.ts`, `src/lib/loop-store.ts`, and their tests)
  - [x] 47.1 Create `src/lib/looper.ts`
    - Constants `BPM_MIN`, `BPM_MAX`, `DEFAULT_BPM`, `BEATS_PER_BAR`, `BARS_CHOICES`, `MAX_LAYERS`, `MAX_LAYER_EVENTS`, `LOOP_EPS_MS`, `EXPORT_TAIL_MS`, `EXPORT_REPEATS_CHOICES`, `DEFAULT_EXPORT_REPEATS`; `Division`, `Layer`, `ScheduledEvent`, `clampBpm`, `clampBars`, `beatMs`, `barMs`, `loopLengthMs`, `exportDurationMs`, `quantize`, `quantizeInLoop`, `latencyOffsetMs`, `buildLayer`, `scheduleWindow`, `clickTimes`, `addLayer`, `toggleMute`, `deleteLayer`, `clearLayers`, `loopPositionLabel` exactly as in the design; import `normaliseEvents` from `take.ts`; no DOM or audio import; nothing throws
    - _Requirements: 25.1, 25.2, 25.4, 25.5, 25.8, 25.9, 25.10, 25.11, 25.12, 25.13, 25.15, 25.19_
  - [x] 47.2 Create `src/lib/loop-store.ts`
    - `LOOP_KEY = 'omuziki.loop.v1'`, `LoopSet`, `DEFAULT_LOOP_SET`, `parseLoopSet`, `serialiseLoopSet`, `loadLoopSet`, `saveLoopSet`; `parseLoopSet` validates field by field, drops invalid and duplicate-id Layers, keeps at most 8 Layers of at most 500 normalised events, never throws; `loadLoopSet` and `saveLoopSet` wrap storage in try/catch
    - _Requirements: 25.17, 25.18_
  - [x] 47.3 Write property test in `src/lib/looper.p66.test.ts`
    - **Property 66: quantize is idempotent and stays within half a step**
    - **Validates: Requirements 25.9, 25.8**
  - [x] 47.4 Write property test in `src/lib/looper.p67.test.ts`
    - **Property 67: loopLengthMs follows the formula and clamps its inputs**
    - **Validates: Requirements 25.2, 25.15**
  - [x] 47.5 Write property test in `src/lib/looper.p68.test.ts`
    - **Property 68: scheduleWindow returns each unmuted event exactly once per loop pass**
    - **Validates: Requirements 25.13, 25.7**
  - [x] 47.6 Write property test in `src/lib/looper.p69.test.ts`
    - **Property 69: scheduleWindow returns nothing from muted Layers or before the loop start**
    - **Validates: Requirements 25.12, 25.13**
  - [x] 47.7 Write property test in `src/lib/looper.p70.test.ts`
    - **Property 70: Click times fall on the beat grid exactly once per window partition**
    - **Validates: Requirements 25.4, 25.5, 25.13**
  - [x] 47.8 Write property test in `src/lib/looper.p71.test.ts`
    - **Property 71: Layers never exceed 8, and mute, delete, and clear behave as set operations**
    - **Validates: Requirements 25.11, 25.12**
  - [x] 47.9 Write property test in `src/lib/looper.p72.test.ts`
    - **Property 72: A recorded Layer's events lie inside the loop, ordered and paired**
    - **Validates: Requirements 25.8, 25.9, 25.6**
  - [x] 47.10 Write property test in `src/lib/loop-store.p75.test.ts`
    - **Property 75: Loop_Set round trip**
    - **Validates: Requirements 25.17**
  - [x] 47.11 Write property test in `src/lib/loop-store.p76.test.ts`
    - **Property 76: parseLoopSet never throws and returns a valid set**
    - **Validates: Requirements 25.17, 25.18**
  - [x] 47.12 Write unit tests in `src/lib/looper.test.ts`
    - `loopPositionLabel` gives bar 1 beat 1 at 0, bar 2 beat 3 at the right time, and a Count_In number (4, 3, 2, 1) for a negative position; `latencyOffsetMs` clamps to 0 and 150 and returns 0 for `undefined`, `NaN`, and negative values; `buildLayer` drops an event at exactly the loop length and keeps one at `loopLength - 1`; `quantizeInLoop` at the last grid point returns `loopLength - 1`; `loadLoopSet` with a fake storage that throws returns the default
    - _Requirements: 25.8, 25.10, 25.18, 25.19_

- [x] 48. Audio timing: voice start times, engine, scheduler, replay sink (owner of `src/lib/audio/voice-pool.ts`, `src/lib/audio/synth/drum.ts`, `xylophone.ts`, `pluck.ts`, `held-pipe.ts`, `src/lib/audio/engine.ts`, `src/lib/audio/scheduler.ts`, `src/lib/audio/replay-sink.ts`, and their tests)
  - [x] 48.1 Add the release time to `src/lib/audio/voice-pool.ts`
    - `Voice.stop(releaseMs?: number, at?: number)`; `VoicePool.release(voice, releaseMs?, at?)` passes `at` to `voice.stop`; the cap, eviction, and `startedAt` rules do not change; keep existing tests passing
    - _Requirements: 23.7, 24.6_
  - [x] 48.2 Add `when` to the four synth factories
    - In `synth/drum.ts`, `xylophone.ts`, `pluck.ts`, and `held-pipe.ts` add a trailing optional `when?: number` to each `create...Voice`; use `const t = when ?? ctx.currentTime` for every start, `setValueAtTime`, and ramp; `startedAt: t`; each `stop(releaseMs, at)` uses `const now = at ?? ctx.currentTime`; the existing `try/catch` around `osc.stop` stays; behaviour with no `when` is unchanged
    - _Requirements: 23.7, 25.13_
  - [x] 48.3 Add scheduling to `src/lib/audio/engine.ts`
    - `playTarget(id, pos?, when?)`, `releaseTarget(id, when?)`, `playClick(accent, when?)` through a `clickGain` (gain 0.5) connected to `ctx.destination` and not to `masterGain`, `cancelScheduled()`; a `when` later than `ctx.currentTime + 0.001` defers `recordHit` with a timer of `(when - ctx.currentTime) * 1000` ms kept in a set; `msSinceLastHit` returns `Math.max(0, ...)`; add the new members to the `Engine` interface; `// TODO(cultural-review)` is not needed (no cultural data)
    - _Requirements: 23.7, 23.14, 25.4, 25.14_
  - [x] 48.4 Create `src/lib/audio/scheduler.ts`
    - `TICK_MS = 25`, `LOOKAHEAD_MS = 100`, `START_DELAY_S = 0.05`, `SchedulerDeps`, `SchedulerSource`, `Scheduler`, `createScheduler(deps)` exactly as in the design; a late timer widens the window; `onEnd` is called once for a finite source; `pause()` returns the position and stops the timer; no `setTimeout` global use inside (use `deps.setTimer`)
    - _Requirements: 23.7, 24.6, 24.7, 24.10, 25.13_
  - [x] 48.5 Create `src/lib/audio/replay-sink.ts`
    - `ReplaySinkDeps`, `ReplaySink`, `createReplaySink(deps)`: `fire` handles `down`, `up`, and `click`; a `down` for which `playTarget` returns `null` is not added to the held set and not lit; visual timers of `max(0, (whenSec - nowSec()) * 1000)` ms call `setLit`; `releaseAll` and `releaseTargets` release, unlight, clear the matching timers, and (for `releaseAll`) call `engine.cancelScheduled()`
    - _Requirements: 23.6, 24.6, 24.8, 25.12, 25.13_
  - [x] 48.6 Write property test in `src/lib/audio/scheduler.p73.test.ts`
    - **Property 73: The scheduler fires every event once at anchor plus its time, within the lookahead**
    - Use a fake clock and fake timers; no real `AudioContext`
    - **Validates: Requirements 23.7, 24.6, 24.7, 25.13**
  - [x] 48.7 Write property test in `src/lib/audio/replay-sink.p74.test.ts`
    - **Property 74: releaseAll leaves no held or lit replayed Target**
    - **Validates: Requirements 24.6, 24.8, 25.12, 23.6**
  - [x] 48.8 Write unit tests in `src/lib/audio/engine-schedule.test.ts`
    - With a fake `AudioContext`: `playTarget(id, undefined, when)` makes the voice start at `when`; the hit log entry is added after the timer, not at once; `cancelScheduled` clears the timers; `releaseTarget(id, when)` calls `stop` with `at = when`; `playClick` connects only to the click gain and never to `masterGain`; a call without `when` behaves as before
    - _Requirements: 23.7, 23.14, 25.4_

- [x] 49. Session controller (owner of `src/lib/session.ts` and `src/lib/session.test.ts`)
  - [x] 49.1 Create `src/lib/session.ts`
    - `SessionDeps`, `SessionState`, `Session`, `createSession(deps)` as in the design: owns the Recorder, Scheduler, Replay_Sink, Takes with Blobs, Layers, and `TransportState`; every timestamp is `engine.ctx.currentTime * 1000`; flows 1 to 7 of the design (record a Take, play a Take with auto-activate and restore, loop playback, record a Layer with Count_In at position `-barMs`, mute and delete, export with `exportDurationMs`, stop on leaving Play mode); `noteDown` and `noteUp` record only user presses, never replayed ones; Pause is ignored while recording; Stop during a Layer recording discards it; tempo and bars are ignored with Layers present; saves the Loop_Set after each change; UI snapshot every `UI_TICK_MS = 250` while the Transport runs; `dispose()` stops everything and releases the Recorder
    - _Requirements: 5.2, 5.5, 23.1, 23.3, 23.4, 23.5, 23.8, 23.10, 23.11, 23.12, 23.13, 23.15, 24.5, 24.6, 24.7, 24.8, 24.9, 24.10, 24.15, 25.3, 25.5, 25.6, 25.7, 25.10, 25.11, 25.12, 25.15, 25.16, 25.17_
  - [x] 49.2 Write unit tests in `src/lib/session.test.ts`
    - With fake engine, recorder, timers, storage, and `setActive`: recording stores presses and releases and ends at the cap with `take.full`; replayed events are not recorded; Play auto-activates, Stop restores, `userChangedActive` cancels the restore; a Take with four instruments activates three and sets `take.undisplayed`; Pause then Play continues from the same position and releases held Targets on Pause; Record layer runs the Count_In, records one loop, adds the Layer, and keeps playing; Stop in the Count_In discards the Layer; the ninth Layer is refused with `loop.limit`; tempo is locked with Layers; mute and delete release the Layer's Targets; Export calls `shareOrDownload` once and Stop during Export discards the Blob; the Loop_Set is saved after each change and loaded at creation
    - _Requirements: 23.1, 23.3, 23.5, 23.8, 23.10, 23.11, 23.12, 24.6, 24.7, 25.3, 25.5, 25.6, 25.11, 25.12, 25.15, 25.17_

- [x] 50. Interface (owner of `data/i18n.json`, `src/lib/views/RecordBar.svelte`, `TakePanel.svelte`, `LoopPanel.svelte`, `src/lib/views/transport-ui.test.ts`)
  - [x] 50.1 Add strings to `data/i18n.json`
    - `en` and `lg` (Luganda marked TBC) values for every key in the design list of Iteration 5 (transport, take, loop, and source keys); keep `i18n.p17` passing
    - _Requirements: 24.2, 24.3, 25.1_
  - [x] 50.2 Rewrite the transport row in `src/lib/views/RecordBar.svelte`
    - Props: `state` (the Session snapshot), `onRecord`, `onToggle`, `onStop`, `compact`, `reducedMotion`, `tr`, and `onShareTake`, `onDownloadTake`, and the Loop handlers passed through to the panels; one non-wrapping row of Record, Play or Pause, Stop, and More (44 px minimum, labelled, `aria-pressed` on Record and Play or Pause as in 24.3 and 24.4, `aria-expanded` and `aria-controls` on More); text position with `role="timer"`; progress bar only when `!reducedMotion`; one-line status; the More overlay (`position: absolute; bottom: 100%; max-height: 60dvh; overflow: auto`) holds two tabs (`role="tablist"`, Take and Loop) and Escape closes it; the wide layout shows the same panel inline under the row; the component no longer creates a Recorder or an `<audio>` element
    - _Requirements: 19.5, 24.2, 24.3, 24.4, 24.13, 24.14, 5.2_
  - [x] 50.3 Create `src/lib/views/TakePanel.svelte`
    - Labelled `select` of kept Takes ("Take n, m:ss"), Share and Download (44 px, disabled when the current Take has no Blob), the undisplayed-instrument note, a "no Takes" text
    - _Requirements: 23.4, 23.10, 23.13_
  - [x] 50.4 Create `src/lib/views/LoopPanel.svelte`
    - Tempo number input (60 to 180, step 1, `change` calls `onBpm`) with minus and plus buttons, bars `select`, Click toggle, Quantize `select`, Record layer, a Layer list (name "Layer n", event count, Mute with `aria-pressed` and a name that includes the number, Delete), Clear all, Export repeats `select` (1 to 4) and Export, a polite live region (Count_In, Layer recording, Layer added, limit reached), the position or Count_In as text, tempo and bars `disabled` with the locked message while `locked`, all other controls disabled while `exporting` except Stop (which lives in the bar); every control at least 44 by 44 px
    - _Requirements: 25.1, 25.3, 25.11, 25.12, 25.16, 25.19, 25.20_
  - [x] 50.5 Write component tests in `src/lib/views/transport-ui.test.ts`
    - The three transport buttons and More are at least 44 by 44 px with labels; Play flips to Pause with `aria-pressed` when the mode is `playing`; Record has `aria-pressed` while recording and Play or Pause is ignored then; More has `aria-expanded` and Escape closes the overlay; Mute buttons have `aria-pressed` and a name with the Layer number; tempo and bars are disabled while locked; no progress bar renders with `reducedMotion`; the Take Share button is disabled for a Take with no Blob
    - _Requirements: 19.5, 24.2, 24.3, 24.4, 24.14, 25.1, 25.3, 25.12, 25.20_

- [x] 51. App wiring (owner of `src/App.svelte`; runs after 41.6 and 41.7)
  - [x] 51.1 Wire the Session in `src/App.svelte`
    - Create the Session when the engine exists, with `setLit` writing a new `replayLit` rune, `getActive` and `setActive` over `active`, and `pickerOf` built from `targetsForPicker` over the full Target list; compute `litAll` (keyboard `lit` or `replayLit` per id) and pass it as `lit` to `StageComp` and `FallbackView`; `onPlay`, `onRelease`, and the key router `down` and `up` also call `session.noteDown` and `session.noteUp` (not the Learn press path); pass the Session snapshot and methods to `RecordBar`; mirror `session.subscribe` into a `$state`; `dispose` on destroy
    - _Requirements: 23.1, 23.6, 23.12, 24.2, 25.14_
  - [x] 51.2 Space shortcut and mode changes in `src/App.svelte`
    - Window `keydown` handler that calls `spaceToggles` with the event target info and, when true, `preventDefault()` and `session.toggle()`; `session.stop()` when `mode !== 'play'`; `toggle(id)` calls `session.userChangedActive()`; Space is not added to the keymap
    - _Requirements: 23.11, 24.11, 24.12, 24.15_

- [x] 52. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 53. Build, budget, and checks
  - [x] 53.1 Run `npm run test`, `npm run build`, `npm run check-budget`
    - Fix any failure at its source (including `no-network.test.ts` for the new modules); if the shell JS is over 150 KB gzip, move `LoopPanel.svelte` and `TakePanel.svelte` behind a dynamic import and never raise a limit; record gzip sizes for the docs task
    - _Requirements: 6.3, 5.5_
  - [x] 53.2 Run `node scripts/check-a11y.mjs` and `node scripts/validate-data.mjs`
    - Fix any failure from the new controls (labels, 44 px, reduced motion, i18n parity)
    - _Requirements: 7.2, 24.2, 25.1_

- [x] 54. Docs update
  - [x] 54.1 Update `docs/performance.md`
    - Add the sizes from 53.1, the no-scroll check at 465 x 850, 360 x 640, 320 x 568 with the More overlay open, rows for loop drift over 2 minutes, scheduler tick cost, and frame time during a Take replay; leave device values as "not yet measured"
    - _Requirements: 19.5, 25.13_
  - [x] 54.2 Update `docs/kiro-usage.md`
    - Add this iteration: spec update, Properties 60 to 76, the decisions that the design records (re-synthesis instead of Blob playback, clicks outside the master output, tempo lock, Space handled, auto-activate), bugs actually found; mark anything not done as "not used"
    - _Requirements: 9.3_
  - [x] 54.3 Update `docs/demo-script.md`
    - Add shots: record a Take and watch the instruments replay it, pause and resume, build a loop with a Count_In and two Layers, mute a Layer, export the mix; no unverified claims
    - _Requirements: 9.4_
  - [x] 54.4 Update `docs/instrument-notes.md`
    - State that the tempo range (60 to 180), the bar choices (1, 2, 4), the click, and the quantize grid are user-interface limits and not claims about any traditional tempo or rhythm
    - _Requirements: 25.21_

- [x] 55. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Iteration 6: Requirements 26 to 32 (written after the work; all done)

- [x] 56. Instruments: ensaasi and endingidi (tunings, builders, synth, engine, picker, icons, i18n, lessons, tests) _Requirements: 26.1 to 26.3_
- [x] 57. Xylophone voice, skins and textures _Requirements: 26.4, 26.6_
- [x] 58. Picker grayscale and limit toast, with the fixed-size icon _Requirements: 26.5_
- [x] 59. Arrange in Settings, mouse support, dancer arrange, camera framing, label refit _Requirements: 27.1 to 27.5_
- [x] 60. Lessons: picker, speed, instrument filter, real instrument, lesson-only keys, 15 lessons _Requirements: 28.1 to 28.4_
- [x] 61. Dance motion, walking, pauses, turning, hip shake, Properties 77 to 83 _Requirements: 29.1 to 29.6_
- [x] 62. Outfits, raffia, pelt, folds, cloth sway, leg cut, Properties 82 and 84 _Requirements: 30.1 to 30.5_
- [x] 63. Chorus of five voices, Property 85; endingidi third pass, Property 87 _Requirements: 31.1, 31.2, 26.3_
- [x] 65. Time-stamped file names and a main-row Download button _Requirements: 33.1, 33.2_
- [x] 66. Quality profile from the device (quality.ts, scene, dancers, garments, App, page settings), Properties 88 and 89 _Requirements: 34.1 to 34.4_
- [x] 67. Icon-only compact bar and chips, extra quality cuts, automatic 2D fallback, singers off everywhere, dancers off on phones, Property 90 _Requirements: 35.1 to 35.4_
- [x] 64. Rename to Omubala Studio; docs and changelog updated _Requirements: 32.1_
## Notes

- Iteration 5 (tasks 46 to 55) has no optional tasks; all of them are required.

- Iteration 4 (tasks 37 to 45) has no optional tasks; all of them are required.
- Iteration 3 (tasks 25 to 36) has no optional tasks; all of them are required.
- Iteration 2 (tasks 15 to 24) has no optional tasks; all of them are required.
- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements for traceability.
- Property tests validate the 23 correctness properties in `design.md`; unit and audit tests cover static facts.
- Timing requirements (1.1, 1.4, 3.2) and offline behaviour (6.1) are measured on the Reference_Device and recorded in `docs/performance.md`, not asserted in automated tests.
- Stretch items (ensemble mode, recorded samples) are out of scope.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.2", "2.3", "3.1", "3.6", "4.1", "5.1", "7.1", "8.1", "10.2"] },
    { "id": 2, "tasks": ["2.4", "3.2", "3.3", "3.4", "3.7", "3.8", "3.10", "3.11", "3.12", "3.13", "4.2", "5.2", "5.3", "5.4", "5.5", "7.2", "7.3", "7.4", "7.5", "7.6", "8.2", "8.3", "10.3"] },
    { "id": 3, "tasks": ["3.9", "5.6", "5.7", "5.8", "10.1"] },
    { "id": 4, "tasks": ["5.9", "9.1", "10.4"] },
    { "id": 5, "tasks": ["9.2", "9.3", "9.4", "9.5", "9.6", "9.9"] },
    { "id": 6, "tasks": ["3.5", "9.7", "9.8"] },
    { "id": 7, "tasks": ["12.1", "12.2"] },
    { "id": 8, "tasks": ["13.1", "13.2", "13.3", "13.4", "13.5", "13.6", "13.7"] },
    { "id": 9, "tasks": ["15.1", "16.1", "17.1", "18.1", "18.2", "19.1", "20.1", "20.2", "21.1"] },
    { "id": 10, "tasks": ["15.2", "15.4", "15.6", "15.9", "16.4", "16.5", "17.3", "18.3", "18.6", "18.7", "18.8", "19.3", "19.4", "19.5", "20.3", "20.4", "20.7", "21.2"] },
    { "id": 11, "tasks": ["15.3", "15.5", "15.7", "16.2", "20.5"] },
    { "id": 12, "tasks": ["15.8", "16.3", "18.4"] },
    { "id": 13, "tasks": ["16.6", "17.2"] },
    { "id": 14, "tasks": ["17.4", "18.5"] },
    { "id": 15, "tasks": ["18.9", "20.6"] },
    { "id": 16, "tasks": ["19.2"] },
    { "id": 17, "tasks": ["20.8", "21.3"] },
    { "id": 18, "tasks": ["23.1", "23.2", "23.3", "23.4", "23.5"] },
    { "id": 19, "tasks": ["25.1", "25.5", "25.6", "25.7", "26.1", "27.1", "27.2", "27.3", "28.1", "29.1", "31.1", "31.4", "32.1", "33.1"] },
    { "id": 20, "tasks": ["25.2", "25.3", "26.2", "26.3", "27.4", "27.5", "27.6", "27.7", "27.8", "28.2", "28.3", "28.4", "28.5", "29.2", "29.3", "29.4", "29.5", "29.6", "30.1", "31.2", "31.3", "31.5", "31.6", "33.2"] },
    { "id": 21, "tasks": ["25.4", "30.2", "31.7"] },
    { "id": 22, "tasks": ["25.8", "29.7", "32.2"] },
    { "id": 23, "tasks": ["29.8"] },
    { "id": 24, "tasks": ["29.9", "30.3"] },
    { "id": 25, "tasks": ["30.4", "32.4"] },
    { "id": 26, "tasks": ["30.5", "30.6"] },
    { "id": 27, "tasks": ["32.3"] },
    { "id": 28, "tasks": ["34.1"] },
    { "id": 29, "tasks": ["34.2"] },
    { "id": 30, "tasks": ["35.1", "35.2", "35.3", "35.4", "35.5"] },
    { "id": 31, "tasks": ["37.1", "37.3", "39.1", "41.1"] },
    { "id": 32, "tasks": ["37.2", "37.4", "37.5", "39.2", "39.3", "39.4", "41.2", "41.3"] },
    { "id": 33, "tasks": ["37.6", "37.7", "37.8", "37.9", "37.10", "37.11", "37.12", "37.13", "37.14", "38.1", "39.5", "40.1", "41.6"] },
    { "id": 34, "tasks": ["38.2", "38.3", "40.2"] },
    { "id": 35, "tasks": ["40.3", "41.4"] },
    { "id": 36, "tasks": ["40.4", "41.5", "41.7"] },
    { "id": 37, "tasks": ["43.1"] },
    { "id": 38, "tasks": ["43.2"] },
    { "id": 39, "tasks": ["44.1", "44.2", "44.3", "44.4"] },
    { "id": 40, "tasks": ["46.1", "46.2", "48.1", "48.2", "50.1"] },
    { "id": 41, "tasks": ["46.3", "46.4", "46.5", "46.6", "46.7", "46.8", "46.9", "46.10", "47.1", "48.3"] },
    { "id": 42, "tasks": ["47.2", "47.3", "47.4", "47.5", "47.6", "47.7", "47.8", "47.9", "47.12", "48.4", "48.8"] },
    { "id": 43, "tasks": ["47.10", "47.11", "48.5", "48.6"] },
    { "id": 44, "tasks": ["48.7", "49.1"] },
    { "id": 45, "tasks": ["49.2", "50.2", "50.3", "50.4"] },
    { "id": 46, "tasks": ["50.5", "51.1"] },
    { "id": 47, "tasks": ["51.2"] },
    { "id": 48, "tasks": ["53.1"] },
    { "id": 49, "tasks": ["53.2"] },
    { "id": 50, "tasks": ["54.1", "54.2", "54.3", "54.4"] }
  ]
}
```
