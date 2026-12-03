# Omubala Studio — Pitch Document

*Kiroween 2026 · Costume Contest*

---

## The problem in one sentence

Millions of young Ugandans have no affordable, accessible way to hear, learn or play their own traditional instruments.

---

## The problem in depth

Uganda has a rich musical heritage: engoma drums, amadinda xylophones, adungu harps, enkwanzi panpipes and more. These instruments are found in ceremonies, schools and cultural centres — but rarely in the hands of the students who would most benefit from learning them.

Three barriers keep them out of reach:

**1. Cost.** A well-made engoma or amadinda costs more than most families earn in a month. School music departments across East Africa have fewer instruments than students.

**2. Access to teachers.** Skilled players are concentrated in a few urban centres. A secondary-school music teacher in a rural district may have never held the instruments she is expected to teach.

**3. No digital alternative.** Western instruments dominate every mainstream music app. No quality, offline-capable digital experience exists for these instruments on the low-end Android phones that most young Ugandans actually own.

The result: each generation knows less about playing these instruments than the one before. When knowledge stops being transmitted, it starts to disappear.

---

## The solution

**Omubala Studio** is a Progressive Web App that lets anyone play, learn and record eight traditional Ugandan instruments on a mid-range Android phone — with no internet connection, no accounts and no cost.

It fits in a 68 KB JavaScript shell. It synthesises every sound in the browser with the Web Audio API, so there are no audio files to download. The first time you open it, it caches itself for offline use. After that, it works on a plane.

The experience is designed to feel alive: a dark 3D stage where glowing instruments emerge from the darkness, animated spirit dancers that move to the tempo of your playing, sparks on every hit. It is not a sampler or a MIDI keyboard — it is a playable instrument experience, built with the Kiroween aesthetic, that also happens to teach.

---

## The eight instruments

All names, tunings and sounds are TBC until reviewed by a Ugandan musician or cultural institution.

| Instrument | Type | Sound synthesis |
|---|---|---|
| Engoma / Engalabi | Drums (4 drums) | Modal synthesis: 6 decaying tones, Bessel-function ratios, centre/edge mix, stone-rattle layer |
| Amadinda / Embaire | Xylophones | Decaying partials per bar |
| Endere | Flute | Held-pipe synthesis with breath noise |
| Adungu | Arched harp | Plucked string synthesis |
| Akogo | Thumb piano | Plucked string synthesis |
| Enkwanzi | Panpipe | Held-pipe synthesis |
| Ensaasi | Gourd shaker | Band-passed noise burst |
| Endingidi | Bowed tube fiddle | Bow-modelled synthesis with vibrato |

---

## Who it is for

**Primary: Nakato, secondary-school music teacher.**
No instruments, 50 students, a smartphone. She can run a practice session for every student at once. Each student taps through a slow lesson while the app glows the next note on the real 3D instrument and grades their timing.

**Primary: Brian, young Kampala beatmaker.**
He wants Ugandan sounds for his music. He opens the app, picks an instrument, lays down a groove, records it and exports. No internet, no subscription, no latency that kills the vibe.

**Secondary:** diaspora learners who have no way to hear or learn these instruments at all; cultural centres looking for a low-cost digital tool; researchers with no access to instruments.

---

## What makes it different

**1. Synthesised, not sampled.**
Every sound is generated in real time by the browser. No audio files means no download, no copyright issues and no need to record a musician — which matters enormously for a project where fair attribution and consent are non-negotiable.

**2. Offline-first on a 68 KB shell.**
The app caches itself after the first visit. Shell JS is 67.9 KB gzip. The 3D Stage lazy-loads at 235 KB gzip. It runs on a Snapdragon 6-series phone with 4 GB RAM.

**3. The cultural honesty system.**
Every unverified fact — name, tuning, lesson, garment shape, Luganda label — carries a visible TBC badge in the UI and `"status": "TBC"` in the data. A custom Kiro agent reviews every session for missing markers. No consultant is named until one confirms in writing. This is not a footnote — it is built into the data model.

**4. The Kiroween experience.**
The 3D Stage is atmospheric, dark and genuinely beautiful: glowing instruments on a fog-shrouded platform, violet spirit-light on the dancers, sparks and a beat light that pulses with the tempo. The visual design enhances function — dark background lets the glowing instruments dominate a small screen; spirit glow communicates activity at a glance.

---

## Technical summary

| Item | Detail |
|---|---|
| Stack | Svelte 5 (runes), TypeScript strict, Vite, vite-plugin-pwa, three.js, Web Audio API |
| Shell JS | 67.9 KB gzip (budget 150 KB) |
| 3D Stage chunk | 235.0 KB gzip (budget 250 KB) |
| Precache total | 1838 KB (budget 5 MB) |
| Dancer assets | 691.4 KB CC0 GLB files (budget 3 MB) |
| Tests | 468 in 155 files, 90 property-based tests (fast-check) |
| Build CI | Budget check fails the build if any limit is exceeded |
| Offline | PWA service worker, precaches all assets on install |
| Privacy | No analytics, no accounts, no network calls, nothing leaves the device |

---

## Built with Kiro

The entire project was built spec-first with Kiro IDE. A single spec file (requirements, design, tasks) drove five build iterations from blank repository to full application.

Four always-on steering files enforced constraints in every session: bundle budgets and timing windows from `tech.md`, file layout from `structure.md`, scope from `product.md`, and cultural rules from `culture-and-ethics.md`.

Six agent hooks automated the development loop: tests, data validation, accessibility checks and budget checks on every save; docs updates after each completed task; and a live Devpost form sync via the Devpost MCP server.

A custom cultural-data-reviewer agent scanned `data/` and `docs/` for missing TBC markers and unverified claims across the whole build.

90 property-based tests (fast-check at 100 runs each) found three code bugs that example tests would have missed: a voice-eviction edge case, a cloth-spring denormal, and a loop-layer 100 ms gap.

---

## Business model (described only — none of this is built or validated)

| Direction | Mechanism |
|---|---|
| Freemium | Free tier: all instruments, play and learn. Paid tier: advanced lessons, loop export in multiple formats |
| School licences | Flat annual fee per institution, covering all students; teachers get a management dashboard |
| Sample-pack licensing | High-quality recorded samples (not synthesised) licensed to producers, only with written consent and a revenue-share agreement with the musicians |
| Cultural institution partnerships | White-label version for museums, cultural centres and heritage projects |
| Grant funding | UNESCO, national arts councils, diaspora foundations focused on cultural preservation |

---

## What is TBC

The following have not been reviewed by a Ugandan musician or cultural institution. Each is marked in the data and in the UI:

- All instrument names and spellings
- All tuning values, drum parameters and synth settings
- All lesson patterns (these are practice exercises, not transcribed traditional repertoire)
- All Luganda labels
- Dancer garment shapes, colours and names (gomesi-shape, kanzu-shape, raffia skirt, goat-pelt piece)
- All dance movement (generic emotes from the Quaternius library, not presented as traditional dance)

No consultant is named until one confirms in writing.

---

## What is next

**Immediate.** A Ugandan musician, teacher or cultural institution reviews the TBC list. Any value they correct or confirm moves from TBC to verified.

**Near term.** Five future instruments: endongo (bowl lyre), ennanga (harp/zither), sekitulege (musical bow), endege (ankle bells), agwara/amakondeere (horns and trumpets). Ensemble mode for interlocking xylophone parts.

**Further out.** Original recorded samples with written consent and revenue-share agreements with the musicians who record them. School curriculum packs. Offline-capable teacher dashboard.

---

## Why now

The Kiroween 2026 theme is Resurrection — bringing something back to life with today's tools. These instruments are not dead. They are played today. But the knowledge of how to play them is at risk whenever the barrier to access stays this high. We are lowering that barrier to zero: a phone, a browser, no internet required.

*Omubala Studio. Play your heritage.*
