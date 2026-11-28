# Devpost submission: Omubala Studio

Hackathon: Kiroween 2026 (`kiroween`). Fields below match the live Devpost submission form (fetched via the Devpost MCP `get_submission_requirements`). Items marked **USER MUST FILL** are never answered on the user's behalf.

- Repo URL: `<GITHUB_REPO_URL>` (public GitHub, licence visible in About, `/.kiro` committed and not in `.gitignore`)
- Live app URL: `<LIVE_APP_URL>`
- Demo video: `<YOUTUBE_URL>` (public, under 3 minutes, shot on a phone; see `docs/demo-script.md`)

## Project name
Omubala Studio (name TBC with Luganda speakers)

## Tagline (200 characters max)
Play, learn and record eight Ugandan instruments offline on a phone, with dancers and singers, sounds synthesised in the browser. All names, tunings and lessons are TBC.

## Category
Resurrection. See "Why Resurrection" below.

## Inspiration
Traditional Ugandan instruments are hard to reach without an instrument or a teacher. A phone is a cheaper starting point. We wanted anyone to be able to play, learn and record these instruments, including with no network. Recording and export may also help young producers make and share music; this is a possibility we have not validated.

## What it does
- Play eight instruments with multi-touch: drums (engoma and engalabi, four drums in total), xylophone (amadinda, embaire), flute (endere), adungu, akogo, enkwanzi, ensaasi (gourd shaker) and endingidi (bowed tube fiddle). Instruments that are not active are shown in grayscale.
- Drums are synthesised from six decaying tones per hit, plus a short stone-rattle layer on the three engoma drums. Hitting the centre or the edge of a drum changes the sound. All drum values are TBC sound-design choices.
- Play with two hands on the keyboard (left and right key groups), and have up to 3 instruments active at once.
- Realistic 3D dancers on the Stage. They are the Universal Base Characters and Universal Animation Library by Quaternius (CC0, credited on the About screen). They play generic dance emotes, not a traditional dance, and they follow the tempo and energy of your playing: calmer clips when you play softly or stop, livelier clips when the groove is strong, with playback speed matched to your tempo. You choose a lead pair or the full group, and male, female or both. A violet spirit glow outlines each dancer.
- Dancers wear a kanzu shape (male) or a gomesi shape (female), built in code in plain colours. These shapes, colours and names are TBC pending cultural review.
- Instruments are framed to fill the stage, on a platform, so they are large enough to hit on a phone.
- A settings drawer (gear button) holds dancers (off, lead pair, full group), who dances (both, male, female), background singers, motion (system default or reduce), language (EN or LG, Luganda TBC) and battery saver.
- Playful feedback on every hit: sparks, a ripple ring, and a beat light that pulses with the tempo. Reduced motion turns these effects off.
- Optional wordless synthesised background singers answer the drum groove. They are off by default and turned on in Settings. They are sound design, not a traditional song, and have no lyrics.
- A three.js 3D Stage with all eight instruments, plus a 2D Fallback_View for low-tier devices and keyboard play. On the Fallback_View, or if the dancer models fail to load, a canvas silhouette dancer takes the place of the 3D dancers.
- Learn Mode with 15 lessons (a starter and a longer practice lesson for each instrument), a speed choice that starts slow, an instrument filter, and keys limited to the lesson's instrument. Timing feedback is perfect, good or miss. Lesson patterns are practice exercises and are TBC.
- Arrange mode (Settings, Layout): drag, rotate, orbit and zoom the instruments and the dancers by touch or mouse. The layout is saved on the device.
- Record a take and replay it: the instruments play back the notes you played. Pause, stop, share or download (a Download button appears in the main bar after a take; file names carry the date and time). Build loops with a count-in, up to 8 layers, mute, delete and export.
- Dancers dance from the tempo and intensity of your playing, walk around, pause, and now and then turn round. They wear layered outfits (gomesi-shape dress or tunic with wrap, sash, raffia skirt and goat-pelt piece) whose cloth folds, swings and shakes with the hips. All garment shapes and movements are TBC.
- Record a clip and share or download it. Nothing leaves the device.
- Installable PWA that works offline.
- English labels with Luganda labels (Luganda is TBC).
- Dark, atmospheric "spirits of the night" styling using light and colour only.

## How we built it
- Svelte 5 (runes), TypeScript strict, Vite, `vite-plugin-pwa`.
- Sounds are synthesised with the Web Audio API. No audio files are downloaded.
- Shared synth modules: pluck (adungu, akogo) and held pipe (endere, enkwanzi), plus drum, xylophone, bowed (endingidi), shaker (ensaasi) and chorus synths. The background singers are a small mixed chorus of five synthesised voices. Voice pool capped at 16 voices, with a separate small allowance for the singers.
- Modal drum synthesis: six decaying tones per hit using the mode ratios of an ideal circular membrane (1, 1.59, 2.14, 2.30, 2.65, 2.92), a centre versus edge mix, and a stone-rattle layer. This is an idealised model, not a measurement of any real drum, and every value is TBC (`data/drums.json`).
- The 3D Stage uses three.js. All eight instruments are modelled in code, with no model files. Cloth and skin detail are drawn in code too (folded skirts, woven textures, raffia and pelt geometry). The app loads three CC0 `.glb` files for the dancers (male, female and shared animations; 691.4 KB raw in total, under the 3 MB budget). They are prepared from the Quaternius packs by `scripts/build-dancers.ts`. The garments are built in code (`stage/garments.ts`) and move with spring-based cloth swing (`stage/cloth-sway.ts`) and a beat-driven dance overlay (`stage/dance-motion.ts`, `stage/dance-walk.ts`).
- Dancer logic is pure and tested: clip choice by groove energy, playback rate from tempo, dancer placement, and camera framing that fits the instruments to the stage (`stage/dancers.ts`, `stage/frame.ts`). Sparks, ripples and the beat light are pure functions in `stage/fx.ts`.
- The Stage renders on demand, caps its frame rate (30 fps in battery saver, on a slow device or when quiet) and refreshes shadows only when something changes.
- Measured: initial shell JS 56.9 KB gzip and 3D chunk 229.5 KB gzip (budgets 150 KB and 250 KB). 379 tests in 119 files pass, covering 86 numbered properties (Vitest + fast-check). None of this has been measured on a real phone yet. A build-time budget check fails the build if a limit is exceeded. A quality profile (low, mid, high) chosen from the device tier, pixel ratio, battery saver and Save-Data sets the pixel ratio, shadows, dancer count and cloth detail, and steps down by itself when frames are slow.
- Built spec-first with Kiro: requirements, design, tasks, steering, hooks, a custom agent and MCP. Full write-up: [`docs/kiro-usage.md`](kiro-usage.md). The demo video can be rebuilt from a story file with a scripted pipeline (`npm run demo:all`, see [`docs/demo-automation.md`](demo-automation.md)).

## Challenges
- Keeping input-to-sound latency low and the bundle small on a mid-range Android phone.
- Making a 3D view light enough, with an equivalent 2D fallback. We model every instrument in code instead of shipping model files, and render only on demand.
- Making drums sound like drums with no samples. We used a modal model of six decaying tones. It is an idealised model, not a measurement, and the values are TBC.
- Keeping the dancers and the singers respectful: generic dance emotes that make no claim to be a traditional dance, garment shapes in plain colours marked TBC, and wordless synthesised voices that make no claim to be traditional song.
- Fitting realistic animated characters into the budget: three small CC0 model files (691.4 KB), loaded only when dancers are on, with a canvas silhouette as the fallback.
- Making instruments large and playful on a small screen without hurting frame rate: camera framing that fits the instruments to the stage, and capped sparks.
- Representing the instruments respectfully without inventing facts. Tunings, rhythms, names and Luganda strings are flagged TBC in data and in the UI.

## Accomplishments
- Eight instruments playable end to end with synthesised sound and no downloaded audio.
- Shell JS of 39.8 KB gzip and a 3D chunk of 218.9 KB gzip, both under budget, with dancer assets of 691.4 KB.
- Four drums, two-hand keyboard play and up to 3 instruments at once.
- Animated 3D dancers that follow the groove, with a lead-pair or full-group choice and a settings drawer.
- 86 numbered properties (379 tests in 119 files) covering core logic such as the voice limit, hit classification, lesson parsing, camera framing, arrange layout, takes, the loop scheduler, dancer joint limits, walking and cloth swing.
- A TBC marker system visible in the app and in the data.

## What we learned
- Writing correctness properties up front exposed edge cases (voice eviction, malformed lesson files) before the UI existed.
- Steering files kept cultural claims marked TBC across the whole build.
- (Add any further personal lessons here, only if true.)

## What's next
See [`docs/future-work.md`](future-work.md). Nothing there is built. In short: Future_Instruments (listed as future work only), ensemble mode, review of all content by Ugandan musicians or a cultural institution, recorded samples only with written consent and a revenue-share agreement.

## Why Resurrection
The category asks to bring older technology back with today's tools. We bring traditional instruments into a digital form that runs on a phone and works offline. We make no claim that the instruments are "dead"; they are played today, and our aim is access and learning.

## What is TBC
All instrument names and spellings, tunings, rhythms and lesson content, all Luganda strings, the dancer garments (tunic and wrap, gomesi-shape dress, sash, raffia skirt, goat pelt; shapes, colours, fabric patterns and names), the dance movement, all lesson patterns, and the sounds and pitches of the shaker and the endingidi. The dancers are generic animated figures using generic dance emotes from the Quaternius animation library. They follow the player's tempo and intensity and are not claimed to be a traditional dance (Baakisimba and Muwogola are used only to describe the pace blend). All of this awaits review by a Ugandan musician or cultural institution. No consultant is named until one is confirmed. The About screen credits the tradition and lists the TBC data.

## Built with (tags)
`svelte`, `typescript`, `vite`, `three.js`, `web-audio-api`, `pwa`, `vitest`, `fast-check`, `kiro`

## Business model (described only, not built, none validated)
Freemium for individuals, school licences, sample-pack licensing, revenue share with musicians whose playing is recorded.

## Devpost form fields

| Field (id) | Required | Answer |
|---|---|---|
| Submitter Country of Residence (29616) | Yes | **USER MUST FILL** (dropdown; check the excluded-country list on the form) |
| Age of majority affirmed (29617) | Yes | **USER MUST FILL** (checkbox, personal affirmation) |
| Eligible Jurisdiction (29638) | Yes | **USER MUST FILL** (checkbox, personal affirmation) |
| Category (29618) | Yes | Resurrection |
| Public GitHub repo URL (29619) | Yes | `<GITHUB_REPO_URL>` |
| Working demo URL (29620) | Yes | `<LIVE_APP_URL>` |
| Testing instructions (29621) | No | Open the live URL on a phone. Tap an instrument in the picker, then tap the Stage to play. Open Learn Mode for lessons. Use Record to capture a clip. No login. Works offline after first load. |
| How the project meets the Kiro requirement (29622) | Yes | Paste a short version of [`docs/kiro-usage.md`](kiro-usage.md), naming only what was actually used. |
| Pre-existing code or work (29623) | No | Starter: Svelte + Vite scaffold and standard libraries only. Pre-existing work, third-party assets rather than code: Quaternius CC0 models and animations (Universal Base Characters and Universal Animation Library), converted into three `.glb` files by our script `scripts/build-dancers.ts` (CC0 1.0, credited on the About screen; licence text in `public/models/LICENSE-quaternius.txt`). **USER MUST CONFIRM** that no other pre-existing work was used. |
| Bonus Prizes (29624) | No | **USER MUST FILL** (options: Startup Project, Best Student, Best Kiro Crew App, Social Blitz, Blog Prize) |
| Startup details (29625) | No | **USER MUST FILL** only if entering |
| Student details (29626) | No | **USER MUST FILL** only if entering |
| Kiro Crew repo and description (29627) | No | **USER MUST FILL** only if entering |
| Social Blitz post URL (29628) | No | `<POST_URL>` (post must start with #KiroweenHackathon26) |
| Blog post URL (29629) | No | `<BLOG_URL>` (published in the submission period, mentions Kiroween 2026) |
| Registered for Kiroween 2025? (29630) | Yes | **USER MUST FILL** (Yes or No, verified by organisers) |
| Submitter Type (29634) | Yes | **USER MUST FILL** (Individual, Team, Organization) |
| Organization name (29635) | No | **USER MUST FILL** only if an organisation |
| Employee of the sponsor, AWS? (29631) | Yes | **USER MUST FILL** (a Yes answer disqualifies) |
| Hackathon helped you learn? (29636) | Yes | **USER MUST FILL** (personal opinion) |
| Likely to use Kiro again? (29637) | Yes | **USER MUST FILL** (personal opinion) |

## Judging criteria mapping (scale 5)

| Criterion | Where we address it |
|---|---|
| Potential Impact | Offline play on a phone; primary users in `README.md`; impact stated as possibility only |
| Technological Implementation | Kiro usage in `docs/kiro-usage.md`; specs, steering, hooks, 48 property tests; code-built three.js models; modal drum synthesis |
| Design | three.js Stage, Fallback_View, Learn Mode, animated dancers, settings drawer, hit sparks and beat light, respectful atmospheric styling |
| Innovation/Idea | Synthesised traditional instruments (modal drums, wordless singers) with CC0 dancers that follow the groove, in a 39.8 KB shell plus a 218.9 KB 3D chunk, offline |
| Presentation | Demo video under 3 minutes, `docs/demo-script.md` |

## Pre-submit checklist
See `docs/submission-checklist.md`. Fill every placeholder in angle brackets and every **USER MUST FILL** row before submitting.
