# Demo video script — Omubala Studio
# Kiroween 2026 · Costume Contest · target 2:45 · hard limit 2:59

Devpost requires: under 3 min, public on YouTube, shows project working on the device, shows Kiro use.

## Ground rules

- No copyrighted music. Every sound is synthesised live by the app — no music bed.
- Fill every `[__]` with a measured number. If unmeasured, delete the sentence.
- Say on camera at 0:00 and again at 0:28: names, tunings, drum sound values and garment shapes are TBC.
- Do not name a cultural consultant. `data/about.json` has `consultant: null`.
- Do not describe the dance as traditional. The dancers use generic animation emotes.
- Captions on. Judges may watch muted.
- Record phone shots with the device screen recorder. Record voice-over separately for clean audio.

## Narrative arc

The video tells one story: **a haunted stage where heritage comes alive**.

0:00 — the stage opens in darkness. The instruments glow. This hooks the judge in the first 3 seconds.
0:14 — the problem. Brief, specific, human.
0:28 — the solution lands. Instrument tour, two-hand play, three at once.
1:12 — Learn Mode and Record — the teacher and the beatmaker use case.
1:40 — offline, reduced motion, About. Trust and honesty.
1:55 — Kiro. Show the spec, steering, hooks, agent, test run, MCP.
2:40 — end card.

---

## Shot list

| Time | On-screen | Voice-over |
|---|---|---|
| **0:00–0:14** | **THE HOOK.** Installed app, dark screen, tap "Tap to start". The 3D Stage fades in: instruments glow amber in a fog-shrouded darkness. Tap the engoma — sparks fly, a beat light pulses, 3D dancers in layered outfits materialise behind the drum, violet spirit glow outlining them. A synthesised chorus answers. Hold 4 seconds of live playing. Caption: "Omubala Studio. Eight Ugandan instruments. Offline." | *"Tap the drum. The night answers."* |
| **0:14–0:28** | **THE PROBLEM.** Keep the glowing stage in the background. Cut to two stills in sequence: a classroom with no instruments; a phone showing a generic piano app. Caption: "No instruments. No teachers. No local sounds." | *"Millions of young Ugandans have no affordable way to hear or play their own instruments. Good instruments cost money families don't have. Skilled teachers are concentrated in a few cities. And every mainstream music app sounds the same — Western."* |
| **0:28–0:42** | **THE SOLUTION + DISCLOSURE.** Back to live Stage. Tap each instrument in the picker in order: engoma, amadinda, endere, adungu, akogo, enkwanzi, ensaasi, endingidi. Play one note on each. The 3D model changes on stage — each glows a different amber tone. Caption each name with English subtitle. Final caption: "Names, tunings, drum values, garment shapes: TBC pending cultural review." | *"Omubala Studio. Eight traditional Ugandan instruments synthesised in the browser — no audio files, no downloads. It works offline on any phone. Names, tunings, drum sound values and garment shapes are all TBC until Ugandan musicians review them. The dance is not a traditional dance."* |
| **0:42–0:52** | **TWO HANDS + 3 INSTRUMENTS.** Switch to laptop. Zoom on key badges. Play engoma + amadinda + adungu with both hands simultaneously. Tap a 4th instrument — pill message: "You can play up to 3 instruments at once". | *"Plug in a keyboard and both hands play. Up to three instruments at once — each gets its own key group."* |
| **0:52–1:12** | **SETTINGS DRAWER.** Open gear. Show Dancers: Off → Lead pair → Full group (more dancers appear, dancing harder). Who dances: Both → Female. Briefly show Language, Motion, Battery saver. Close. Caption: "Full group, female dancers, reduced motion, Luganda (TBC)." | *"One tap opens the stage controls: a lead pair of dancers or the full group, who dances, singers, motion and battery saver. The glow, the fog, the platform — every visual choice makes the instruments bigger and easier to hit on a small screen."* |
| **1:12–1:30** | **LEARN MODE.** Tap Learn. Show lesson list with TBC badge. Pick Engoma starter at Very slow. The Stage dims except for the next note which glows bright. Play along. "perfect" flashes gold. "miss" flashes red. End card: "Perfect 7 · Good 2 · Miss 1". Caption: "Next note glows. Lesson content is TBC." | *"Learn Mode shows which note comes next on the real instrument, keeps a beat, and grades each hit as perfect, good or miss. A teacher with no instruments can run a whole class. The lesson content is TBC."* |
| **1:30–1:45** | **RECORD → REPLAY → LOOP.** Tap Record. Play 5 seconds on two instruments. Stop. Tap Play — the instruments light up and play back exactly what was played. Open More → Loop → Record layer → play a second part over the count-in. Mute one layer. Download. Caption: "Record, replay, layer, export." | *"Record a take and the instruments play it back. Build loops with layers, mute or export. Everything stays on the device."* |
| **1:45–1:55** | **OFFLINE + REDUCED MOTION.** Airplane mode on (show status bar). Reload — stage loads. Then OS reduce-motion on — dancers stand still, violet glow breathes with the playing energy. Caption: "Offline. Reduce motion: glow follows energy." | *"Airplane mode on. Reload. Still works. Turn on reduce motion and the dancers stand still — the glow breathes with the energy instead."* |
| **1:55–2:05** | **ABOUT.** Tap About. Scroll: Quaternius CC0 credit, the TBC list, Future work (not built), Privacy. Caption: "Credits, TBC list, privacy." | *"The About screen credits Quaternius for the dancer models, credits the tradition, and lists exactly what is still TBC — including the garment shapes. No accounts. No analytics."* |
| **2:05–2:40** | **KIRO TOUR (screen capture, ~4 s each).** 1) `.kiro/specs/omuziki-studio/` — `requirements.md`, `design.md`, `tasks.md`. 2) `.kiro/steering/` — 4 files, linger on `culture-and-ethics.md`. 3) `.kiro/hooks/` — 6 hooks, name `devpost-submission-sync` and `a11y-on-svelte-save`. 4) `.kiro/agents/cultural-data-reviewer.json`. 5) Terminal: `npm run test` — final line "468 passed (468)" in [__] s. 6) Devpost MCP tool call visible in Kiro panel. Caption: "Spec · Steering · Hooks · Agent · 468 tests · Devpost MCP." | *"Built spec-first with Kiro. A requirements file, a design with 90 correctness properties, and a task list drove five build iterations. Four steering files kept the cultural rules in every session. Six hooks run tests, accessibility, budget and data checks on every save, update docs after tasks, and sync this Devpost form live via the MCP. A custom agent reviews the data for missing TBC markers. Four hundred and sixty-eight tests pass."* |
| **2:40–2:45** | **END CARD.** Logo, live URL, repo URL, YouTube channel. Caption: "Play your heritage." | *"Omubala Studio. Play your heritage."* |

Total: ~2:45. 15 s slack before the hard limit.

---

## Timing notes

If over: trim the Kiro tour (cut one screen-capture card). If under: hold the hook shot longer.

Kiro tour cards at 4 s each = 7 cards × 4 s = 28 s. If trimming to 5 cards (cut agent and MCP cards) = 20 s, saving 8 s.

---

## Before you record

- [ ] `npm run test` → all 468 pass. Note the actual duration for the voice-over.
- [ ] `npm run build && npm run check-budget` → "Budget OK".
- [ ] Install the PWA. Open once online. Test offline (airplane mode, reload).
- [ ] Measure input-to-sound latency on the reference phone. Replace `[__]` or delete the sentence.
- [ ] Check the Stage: sparks fire, beat light pulses, dancers appear on first groove, chorus answers.
- [ ] Check dancers wear the tunic-and-wrap (male) and gomesi-shape (female) outfits.
- [ ] Check the two-hand key badges match the voice-over.
- [ ] Check captions on and legible.
- [ ] Record phone with device screen recorder. Record voice-over in a quiet room, mic close.
- [ ] Upload as **public** on YouTube. Paste URL into Devpost form.

## Do not say

- Tunings, rhythms, repertoire or history are authentic or traditional.
- The dance is a traditional dance.
- The singers sing a traditional song.
- The name of a consultant who has not confirmed in writing.
- User counts, adoption or income claims.
