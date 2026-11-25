# Devpost submission: Omuziki Studio

Hackathon: Kiroween 2026 (`kiroween`). Fields below match the live Devpost submission form (fetched via the Devpost MCP `get_submission_requirements`). Items marked **USER MUST FILL** are never answered on the user's behalf.

- Repo URL: `<GITHUB_REPO_URL>` (public GitHub, licence visible in About, `/.kiro` committed and not in `.gitignore`)
- Live app URL: `<LIVE_APP_URL>`
- Demo video: `<YOUTUBE_URL>` (public, under 3 minutes, shot on a phone; see `docs/demo-script.md`)

## Project name
Omuziki Studio (name TBC with Luganda speakers)

## Tagline (200 characters max)
Play, learn and record six traditional Ugandan instruments offline on a phone, with sounds synthesised in the browser. All names, tunings and lessons are TBC.

## Category
Resurrection. See "Why Resurrection" below.

## Inspiration
Traditional Ugandan instruments are hard to reach without an instrument or a teacher. A phone is a cheaper starting point. We wanted anyone to be able to play, learn and record these instruments, including with no network. Recording and export may also help young producers make and share music; this is a possibility we have not validated.

## What it does
- Play six Core_Instruments with multi-touch: drums (engoma, engalabi), xylophone (amadinda, embaire), flute (endere), adungu, akogo and enkwanzi.
- A CSS 3D Stage, with a 2D Fallback_View for low-tier devices and keyboard play.
- Learn Mode with six starter lessons and timing feedback (perfect, good, miss).
- Record a clip and share or download it. Nothing leaves the device.
- Installable PWA that works offline.
- English labels with Luganda labels (Luganda is TBC).
- Dark, atmospheric "spirits of the night" styling using light and colour only.

## How we built it
- Svelte 5 (runes), TypeScript strict, Vite, `vite-plugin-pwa`.
- Sounds are synthesised with the Web Audio API. No audio files are downloaded.
- Shared synth modules: pluck (adungu, akogo) and held pipe (endere, enkwanzi), plus drum and xylophone synths. Voice pool capped at 16 voices.
- Measured: initial shell JS 30.5 KB gzip (budget 150 KB). 60 tests passing, including 23 property tests (Vitest + fast-check). A build-time budget check fails the build if a limit is exceeded.
- Built spec-first with Kiro: requirements, design, tasks, steering, hooks, a custom agent and MCP. Full write-up: [`docs/kiro-usage.md`](kiro-usage.md).

## Challenges
- Keeping input-to-sound latency low and the bundle small on a mid-range Android phone.
- Making a 3D view light enough, with an equivalent 2D fallback.
- Representing the instruments respectfully without inventing facts. Tunings, rhythms, names and Luganda strings are flagged TBC in data and in the UI.

## Accomplishments
- Six instruments playable end to end with synthesised sound and no downloaded audio.
- Shell JS of 30.5 KB gzip.
- 23 property tests covering core logic such as the voice limit, hit classification and lesson parsing.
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
All instrument names and spellings, tunings, rhythms and lesson content, and all Luganda strings. They await review by a Ugandan musician or cultural institution. No consultant is named until one is confirmed. The About screen credits the tradition and lists the TBC data.

## Built with (tags)
`svelte`, `typescript`, `vite`, `web-audio-api`, `pwa`, `css-3d`, `vitest`, `fast-check`, `kiro`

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
| Pre-existing code or work (29623) | No | Starter: Svelte + Vite scaffold and standard libraries only. **USER MUST CONFIRM** that no other pre-existing work was used. |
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
| Technological Implementation | Kiro usage in `docs/kiro-usage.md`; specs, steering, hooks, PBT |
| Design | Stage, Fallback_View, Learn Mode, respectful atmospheric styling |
| Innovation/Idea | Synthesised traditional instruments in a 30.5 KB shell, offline |
| Presentation | Demo video under 3 minutes, `docs/demo-script.md` |

## Pre-submit checklist
See `docs/submission-checklist.md`. Fill every placeholder in angle brackets and every **USER MUST FILL** row before submitting.
