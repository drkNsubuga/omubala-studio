# Devpost submission: Omubala Studio

Hackathon: Kiroween 2026 (`kiroween`). Fields below match the live Devpost submission form (fetched via the Devpost MCP `get_submission_requirements`). Items marked **USER MUST FILL** are never answered on the user's behalf.

**Before submitting, replace every `<PLACEHOLDER>` and fill every USER MUST FILL row.**

- Repo URL: `https://github.com/drkNsubuga/omubala-studio` (public, MIT, `/.kiro` committed)
- Live app URL: `<LIVE_APP_URL>` ← **USER MUST FILL** after deploying
- Demo video: `<YOUTUBE_URL>` ← **USER MUST FILL** after reviewing and uploading `dist-media/demo-master.mp4`

---

## Project name
Omubala Studio

## Tagline (200 characters max)
Eight synthesised Ugandan instruments in a glowing dark stage — play, learn, record, offline. Spirit dancers follow your groove. All names and tunings are TBC pending cultural review.

## Why Costume Contest

Costume Contest asks for a haunting UI that is polished, unforgettable and enhances the app's function. Omubala Studio's 3D Stage is exactly that:

- A pitch-black environment where instruments glow like embers in the dark, with violet spirit-light outlining every dancer.
- Animated 3D dancers in layered outfits that swing with the music — appearing out of the darkness when the groove builds.
- Sparks fly on every hit; a beat light pulses with the tempo.
- The atmospheric "spirits of the night" aesthetic is woven into the product's function: the dark background lets the glowing instruments dominate a small phone screen, the spirit glow on dancers shows activity at a glance, and the reduced-motion mode replaces all movement with a breathing glow so it still communicates energy.
- Every visual decision — the fog, the platform, the instrument scale — was made because it makes the instruments easier to see and play on a phone, not just because it looks spooky.

Resurrection is also a valid fit (bringing instruments into digital reach), but the judges score Design at 20% and the visual presentation is this app's sharpest edge.

---

## Inspiration

Uganda has eight traditional instruments that have carried ceremonies, stories and community life for generations — the engoma drums, the amadinda xylophone, the endere flute, the adungu harp and four more. They are still played. But a secondary-school music teacher in Kampala can have fifty students and not a single instrument to show them. A young producer can own a smartphone full of Western beat-making apps with no way to play the sounds of home. The knowledge of how to play passes person to person — and when the instruments become too expensive or too rare to reach, that chain breaks quietly.

We asked: what if a phone could be the instrument?

Omubala Studio puts eight synthesised Ugandan instruments on any phone. No audio files, no account, no internet after the first load. A pitch-black 3D stage where instruments glow like embers in the dark, spirit dancers follow your tempo, and a synthesised chorus answers your groove. All in 68 KB of JavaScript.

The name "Omubala" (TBC, pending Luganda review) means sound or music. The dark glowing aesthetic — Kiroween's spirits-of-the-night theme — was chosen deliberately: it respects the tradition while making instruments feel alive again. This is the Resurrection category's spirit made tangible.

We built spec-first with Kiro across five iterations. A `culture-and-ethics.md` steering file kept every session honest: no tuning, rhythm or name could be stated as fact without a TBC marker. A custom cultural-data-reviewer agent scanned every session for missing markers. The result is an app that is transparent about what it does not yet know — and built to be corrected by the musicians who do.

A phone is cheap. The question was whether we could make playing these instruments feel alive enough that someone actually wants to open it again.

---

## What it does

**Play.** Eight instruments with multi-touch on a phone or two-hand keyboard play on a laptop. Up to three instruments active at once, each showing its key badges. Inactive instruments turn greyscale so you always know what is on.

- Drums (engoma, engalabi — four drums total): modal synthesis from six decaying tones per hit, plus a stone-rattle layer. Centre vs edge position changes the sound.
- Xylophone (amadinda, embaire): decaying partials per bar.
- Flute (endere): held-pipe synthesis with breath noise.
- Adungu (arched harp), Akogo (thumb piano): plucked string synthesis.
- Enkwanzi (panpipe): held-pipe synthesis.
- Ensaasi (gourd shaker): band-passed noise burst.
- Endingidi (bowed tube fiddle): bow-modelled synthesis with vibrato.

All sounds are synthesised with the Web Audio API. No audio files are downloaded.

**Stage.** A three.js 3D Stage, dark and atmospheric. All eight instrument models are built in code — no model files. 3D dancers in layered outfits (gomesi-shape or kanzu-shape, built in code, TBC) follow the tempo and groove energy: calmer movement when you play softly, livelier when the beat is strong. A lead pair or full group, male, female or both — one tap in Settings. A violet spirit glow outlines each dancer. Canvas silhouette dancer if models fail to load. 2D Fallback_View for low-tier devices.

**Singers.** Optional wordless synthesised background singers answer the drum groove. Sound design only, not a traditional song.

**Settings drawer.** Dancers on/off/lead/group, who dances, background singers, motion (system or reduce), language (EN/LG), battery saver.

**Arrange.** Drag, rotate, orbit and zoom instruments and dancers by touch or mouse. Layout saved on device.

**Learn Mode.** 15 lessons (starter + practice per instrument). Speed chooser, instrument filter, next-note glow on the real 3D instrument. Perfect / good / miss timing feedback. Lesson patterns are practice exercises, TBC.

**Record.** Take recording (note events, not audio). Replay — instruments light up and play back. Pause, stop, download (timestamped filename) or share. Loop composer: count-in, up to 8 layers, mute, delete, quantize, export. Nothing leaves the device.

**Offline.** Installable PWA. Works with airplane mode on after first load.

**Performance.** Shell JS 67.9 KB gzip (budget 150 KB). 3D Stage chunk 235.0 KB gzip (budget 250 KB). Precache 1838 KB (budget 5 MB). Dancer assets 691.4 KB. Drops to 30 fps automatically on slow devices or in battery saver. 2D Fallback_View on low-tier hardware.

---

## How we built it

**Stack.** Svelte 5 (runes), TypeScript strict, Vite, `vite-plugin-pwa`, three.js, Web Audio API.

**Sound.** Modal drum synthesis (six decaying tones, Bessel-function mode ratios 1 / 1.59 / 2.14 / 2.30 / 2.65 / 2.92, TBC). Shared pluck module (adungu, akogo), held-pipe module (endere, enkwanzi), bowed-string synth (endingidi), noise-burst synth (ensaasi), five-voice synthesised chorus. 16-voice pool with 15 ms release fade on oldest voice when full.

**Stage.** All eight instruments modelled in code (no model files). Three CC0 `.glb` dancer files (Quaternius Universal Base Characters + Universal Animation Library, 691.4 KB total) prepared by `scripts/build-dancers.ts`. Garments, folds, raffia and pelt are code-built geometry that swings on damped springs (`stage/cloth-sway.ts`). Dancer motion: clip selection by groove energy, playback rate from tempo, beat-driven pose overlay (`stage/dance-motion.ts`, `stage/dance-walk.ts`). Render on demand, shadow refresh only on change.

**Kiro.** Built spec-first. Full Kiro usage write-up: [`docs/kiro-usage.md`](kiro-usage.md).

---

## Challenges

- Keeping input-to-sound latency below 50 ms on a mid-range Android phone.
- Making the 3D Stage light enough to run well on modest hardware, with an equivalent 2D fallback that is still attractive.
- Synthesising drums convincingly without samples — a modal model that is openly a placeholder (TBC) until a musician reviews it.
- Keeping dancers and singers respectful: generic emotes not presented as traditional dance, garments in plain colours marked TBC, wordless voices not presented as traditional song.
- Fitting a full 3D scene into a 235 KB lazy chunk.
- Representing instruments honestly — every name, tuning and lesson pattern is visibly TBC in the UI and in the data.

---

## Accomplishments

- Eight instruments playable end to end with synthesised sound, no downloaded audio.
- Full 3D Stage, atmospheric dark visual design, animated spirit dancers — all in a 68 KB shell.
- 90 numbered correctness properties (468 tests in 155 files) covering voice limit, hit timing, lesson parsing, camera framing, arrange layout, loop scheduler, dancer joint limits and cloth swing.
- An honest TBC system visible in the app and enforced in every session by a custom Kiro agent.
- Offline-first PWA that installs in one tap and loads in seconds.

---

## What we learned

- Writing correctness properties before the UI existed exposed edge cases (voice eviction order, malformed lesson files, cloth spring denormals) that example tests would have missed.
- Steering files that carry cultural rules into every session meant we never accidentally removed a TBC marker or invented a consultant — the reviewer agent caught two near-misses.
- The Devpost MCP server made it possible to fetch the live submission form mid-session and keep the draft in step automatically via a hook.

---

## What's next

Five future instruments (endongo, ennanga, sekitulege, endege, agwara / amakondeere) are listed as future work only — no playable Stage exists for them. See [`docs/future-work.md`](future-work.md). Priority review: a Ugandan musician or cultural institution to confirm or replace every TBC value. After that: ensemble mode and optional recorded samples (original recordings only, with written consent and a revenue-share agreement).

---

## What is TBC

All instrument names and spellings, tunings, rhythms and lesson content, all Luganda strings, dancer garment shapes (gomesi-shape, kanzu-shape, raffia skirt, goat-pelt piece — shapes, colours and names), all dance movement clips (generic emotes, not traditional dance), all lesson patterns (practice exercises, not transcribed repertoire), and the sounds of every instrument. Each TBC value carries `"status": "TBC"` in `data/` and a visible badge in the UI. No consultant is named until one confirms in writing.

---

## Built with (tags)
`svelte`, `typescript`, `vite`, `three.js`, `web-audio-api`, `pwa`, `vitest`, `fast-check`, `kiro`, `elevenlabs`

---

## Devpost form fields

| Field (id) | Required | Drafted answer |
|---|---|---|
| Submitter Country of Residence (29616) | Yes | **USER MUST FILL** |
| Age of majority affirmed (29617) | Yes | **USER MUST FILL** (personal checkbox) |
| Eligible Jurisdiction (29638) | Yes | **USER MUST FILL** (personal checkbox) |
| Category (29618) | Yes | **Costume Contest** |
| Public GitHub repo URL (29619) | Yes | `https://github.com/drkNsubuga/omubala-studio` |
| Working demo URL (29620) | Yes | `<LIVE_APP_URL>` ← **USER MUST FILL** |
| Testing instructions (29621) | No | Open the live URL on a phone (Chrome or Safari) or laptop. Tap **Tap to start**. Tap an instrument in the top picker, then tap the glowing pads on the stage to play. Open **Learn** for a guided lesson. Tap **Record** to capture a take, then **Play** to replay it. No login required. Works offline after the first load — enable airplane mode and reload to verify. |
| How the project meets the Kiro requirement (29622) | Yes | *(paste the text below)* |
| Pre-existing code or work (29623) | No | Standard libraries and Svelte + Vite scaffold only. Third-party assets (not code): Quaternius Universal Base Characters and Universal Animation Library (CC0 1.0), converted to three `.glb` files by `scripts/build-dancers.ts`. Licence: `public/models/LICENSE-quaternius.txt`. **USER MUST CONFIRM** no other pre-existing work was used. |
| Bonus Prizes (29624) | No | **USER MUST FILL** (Social Blitz, Blog Prize recommended; student/startup if applicable) |
| Startup details (29625) | No | **USER MUST FILL** only if entering |
| Student details (29626) | No | **USER MUST FILL** only if entering |
| Kiro Crew repo (29627) | No | Not entered (no Kiro Crew app) |
| Social Blitz post URL (29628) | No | `<POST_URL>` (must start with #KiroweenHackathon26) |
| Blog post URL (29629) | No | `<BLOG_URL>` (published during submission period, mentions Kiroween 2026) |
| Registered for Kiroween 2025? (29630) | Yes | **USER MUST FILL** (Yes or No, verified by organisers) |
| Submitter Type (29634) | Yes | **USER MUST FILL** (Individual / Team / Organization) |
| Organization name (29635) | No | **USER MUST FILL** only if organization |
| Employee of AWS? (29631) | Yes | **USER MUST FILL** (Yes = disqualified) |
| Hackathon helped you learn? (29636) | Yes | **USER MUST FILL** (personal opinion) |
| Likely to use Kiro again? (29637) | Yes | **USER MUST FILL** (personal opinion) |

---

## Kiro usage write-up (paste into field 29622)

Built spec-first with Kiro IDE across five iterations from blank repo to full app.

**Spec-driven development.** A single spec (`.kiro/specs/omuziki-studio/`) carried `requirements.md`, `design.md` and `tasks.md` through the whole build. The Kiro analyze-requirements tool ran twice in round 1 and surfaced missing edge cases (xylophone key-count range, what happens when xylophone data is rejected). Requirements, design and tasks were updated before any code was written. The spec-first approach meant every module had a testable contract before implementation began. It consistently surfaced missing edge cases that vibe coding would have left as runtime surprises.

**Steering docs.** Four always-on steering files kept every session constrained:
- `tech.md`: single source of bundle budgets, 16-voice limit, 60/150 ms timing windows and device tiers — referenced by the budget script, voice pool, hit classifier and data validator.
- `structure.md`: fixed file layout and test naming conventions.
- `product.md`: scope, non-goals and instrument list.
- `culture-and-ethics.md`: required `"status": "TBC"` on every unverified cultural value, no invented consultants, no data leaving the device. Steered the whole build to stay honest.

**Agent hooks (six).** `test-on-lib-save` runs the full test suite on every `src/lib` save. `validate-data-on-save` runs the data validator on every `data/` save. `a11y-on-svelte-save` runs the accessibility check on every Svelte save. `budget-on-package-change` runs build + budget check on package changes. `update-docs-on-task-done` checks `git diff --stat` after each completed spec task and updates only the affected docs. `devpost-submission-sync` fetches the live Devpost form via MCP and keeps this document current on every project file change — it fires on save, create and delete and skips itself to avoid a loop.

**Custom agent.** `cultural-data-reviewer.json` is a read-only agent (tools: `fs_read`, `grep`) that checks `data/` and `docs/` for missing TBC markers, unverified claims, invented endorsements and future instruments shown as playable. It reports without editing.

**MCP.** Devpost MCP fetched the hackathon rules, judging criteria, submission requirements and key dates during the clarify phase. agentmemory MCP maintained context across sessions.

**Property-based testing.** The design defined 90 numbered correctness properties. Each has a `*.pNN.test.ts` test file with fast-check at 100 runs. 468 tests in 155 files pass. PBT found one spec mismatch (audio-state reducer contract), one generator issue (float ties in clip intensities), and three code bugs (voice eviction edge case, cloth spring denormal, loop-layer first-100-ms gap). Unit tests alone would not have caught the edge-case inputs that triggered those bugs.

**Kiro Powers.** ElevenLabs power used to generate the demo video voice-over (TTS for the narrative script).

---

## Judging criteria mapping (scale 5)

| Criterion | Where we address it |
|---|---|
| Potential Impact | Offline on a phone; no account, no cost; primary users Nakato (teacher, 50 students, no instruments) and Brian (beatmaker seeking local sounds); impact stated as a possibility only, not a claim |
| Technological Implementation | Kiro spec-first build, 4 steering files, 6 hooks, custom cultural agent, 2 MCP servers, 90 PBT properties, 468 tests; ElevenLabs power for video TTS |
| Design | Dark atmospheric 3D Stage, spirit-glow dancers, instrument-first camera framing, sparks + beat light, respectful styling, reduced-motion mode, 2D Fallback_View |
| Innovation/Idea | Synthesised traditional instruments (modal drums, wordless chorus) + CC0 dancers that follow the groove + a cultural honesty system (TBC markers + reviewer agent), all in a 68 KB offline shell |
| Presentation | Demo video under 3 minutes; `docs/demo-script.md` |
