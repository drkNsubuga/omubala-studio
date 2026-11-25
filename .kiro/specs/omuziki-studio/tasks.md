# Implementation Plan: Omuziki Studio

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

- [ ] 13. Docs deliverables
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

## Notes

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
    { "id": 8, "tasks": ["13.1", "13.2", "13.3", "13.4", "13.5", "13.6", "13.7"] }
  ]
}
```
