> **Note to the author (delete before publishing).** This is a draft built only from `docs/kiro-usage.md`, `docs/devpost-submission.md`, `docs/performance.md` and the repo. Rewrite it in your own voice and add your personal experience: why you chose these instruments, what surprised you, what frustrated you. Fill the three link placeholders. Publish it on a third-party platform (for example dev.to or Medium) during the Submission Period, keep the sentence that says it was written for Kiroween 2026, then paste the public URL into the Devpost "Blog post URL" field. Do not add claims you cannot back up, especially about culture, impact or speed.

# Building Omubala Studio with Kiro: eight Ugandan instruments in a 57 KB shell

*I wrote this post as part of the Kiroween 2026 hackathon (Resurrection category). It is about Kiro and about the project I built with it, Omubala Studio.*

- Repo: `<GITHUB_REPO_URL>`
- Live app: `<LIVE_APP_URL>`
- Demo video: `<YOUTUBE_URL>`

## The idea

Traditional Ugandan instruments are hard to reach if you have no instrument and no teacher. A phone is a cheaper place to start. Omubala Studio is an installable web app where you can play, learn and record six instruments: drums (engoma, engalabi), xylophone (amadinda, embaire), flute (endere), adungu, akogo and enkwanzi. It works offline after the first load. Every sound is synthesised with the Web Audio API, so the app downloads no audio files.

It has a CSS 3D Stage, a 2D fallback view for low-end devices and keyboard play, Learn Mode with six starter lessons and perfect/good/miss timing feedback, and recording with share or download. Nothing leaves the device. There are no accounts and no backend.

One caveat comes first, because it shaped everything: the instrument names, tunings, rhythms, lesson content and Luganda strings in the app are all **TBC**. They have not been reviewed by a Ugandan musician or cultural institution. I come back to this below.

## How the spec shaped the build

I used Kiro's fast-task spec workflow: clarify, requirements, design, tasks, review. Two rounds of Kiro's requirements analysis changed the design before any code existed.

**Round 1** noticed that the xylophone had no minimum key count. I set a valid range of 8 to 49 keys, which became Requirement 2.7 and a validation rule for the tuning data.

**Round 2** asked what should happen when the xylophone data is rejected. My answer: the app keeps running with the xylophone disabled. That became Requirement 2.14, and it changed the design. The function `loadTargets` had been all-or-nothing, so one bad data file would have broken the whole app. It now returns `{targets, errors}`, and the other instruments keep working. The same round asked how reduced motion is enforced, which added Requirements 7.6 and 7.7.

Partway through I added adungu, akogo and enkwanzi from my own notes, going from three instruments to six. Because requirements, design and tasks were separate documents, I re-synced all three instead of patching code and hoping.

## Steering for cultural honesty

Four always-on steering files carried the rules through the whole build:

- `tech.md` is the single source for numbers: bundle budgets, the 16-voice limit, the 60 ms and 150 ms timing windows, device tiers and the xylophone key range. Other files must not redefine them.
- `structure.md` fixes the layout and test naming.
- `product.md` fixes scope and non-goals.
- `culture-and-ethics.md` says that any tuning, rhythm, fingering, history or name must carry `"status": "TBC"` until validated, that no consultant is named until one is confirmed, that styling stays atmospheric and respectful, and that no analytics or personal data are collected.

The result is that TBC markers appear in the data files and in the UI, and the About screen lists what is unverified. I can't claim the instruments are represented correctly. I can say the app does not pretend they are.

## Hooks and a custom agent

Four `PostFileSave` hooks were set up: run the tests when a file in `src/lib` is saved, validate the tuning and lesson data, run an accessibility check on Svelte files, and run the build plus the budget check when `package.json` changes. I did not record how often they fired, so I won't claim they caught anything.

A custom agent, `cultural-data-reviewer`, is read-only (`fs_read` and `grep` only). It scans `data/` and `docs/` for missing TBC markers, unverified claims, invented endorsements, future instruments shown as playable, and any hint of analytics or copyrighted material. It reports and never edits.

## Property-based tests: what they found

The design defines 23 correctness properties, each with its own fast-check test file at 100 runs. The properties cover things like the voice limit, hit classification, lesson parsing and the budget checker. The full suite is 30 files and 60 tests, all passing.

Honest findings:

- Property-based testing found **no code bugs**.
- It found **one spec mismatch**. Design Property 10 said the audio state reaches `running` only on a gesture while suspended, but the reducer is stateless. The test asserts the reducer's documented contract (gesture gives running, suspend gives suspended, final state follows the last event). The design wording was corrected to match.
- A minor tooling quirk: the budget script's chunk matcher counts `registerSW.js` (0.1 KB) as a 3D chunk in sub-path builds. It is harmless.

I did not compare spec-driven work against ordinary prompting side by side, so I make no claim about which was faster.

## Parallel sub-agents

Tasks were executed by spec task-execution sub-agents, dispatched in waves ordered by dependency, with up to five running at once. The task list was written so that property tests live in their own files, which kept parallel work from colliding on the same file.

## Numbers

Measured with `npm run build && npm run check-budget`:

- Initial shell JS: 30.5 KB gzip, against a 150 KB budget.
- 3D Stage lazy chunk: about 1 KB gzip, against 250 KB.
- Total precache: 129.3 KB across 18 entries, against 5 MB.
- Tests: 60 passing, 23 of them property tests.

Not measured yet: first paint, instrument-switch time and input-to-sound latency on a real mid-range Android phone, and offline behaviour on the device. `docs/performance.md` lists the method for each. Until I run them, I make no latency claims.

## What is TBC

All instrument names and spellings, tunings, rhythms, lesson content and all Luganda strings. The sounds are synthesised approximations, not recordings. Nobody has endorsed the app, and no consultant is named. Review by Ugandan musicians or a cultural institution is the first thing the project needs.

## What's next

Nothing below is built. Future instruments are listed as future work only, with no playable Stage. Other ideas are an ensemble mode, the content review above, and recorded samples only with written consent and a revenue-share agreement. I also have not validated any business model, and I will not guess at impact.

<!-- Author: add your personal experience here, e.g. what working with Kiro was like for you, in your own words. -->

*Repo: `<GITHUB_REPO_URL>` · Live: `<LIVE_APP_URL>` · Video: `<YOUTUBE_URL>`. Written as part of the Kiroween 2026 hackathon.*

## Update after later iterations
The app grew after this post was first written. It now has eight instruments (ensaasi and endingidi were added), 15 lessons, a stage where you can arrange instruments and dancers, take replay and a loop composer, and dancers with layered outfits that walk, turn and pause. The latest run is 351 tests in 115 files, with the shell at 56.9 KB gzip and the 3D chunk at 229.5 KB. Some numbers earlier in this post are from the first iteration and are kept as they were. Nothing here has been measured on a real phone yet.
