# Demo video script (target 2:45, hard limit under 3:00)

Devpost limit: under 3 minutes, public on YouTube. Judges may watch only the start, so the hook (3D Stage, drum groove, 3D dancers, singers) comes first and the `.kiro` tour comes last.

## Ground rules

- No copyrighted music. Every sound in the video is synthesised live by the app. Do not put a music bed under the voice-over.
- Fill every `[__]` with a number you measured on the device. Do not estimate. If you have no measurement, delete the sentence.
- Say on camera, in these places: names, tunings, drum sound values and garment shapes are TBC (0:00 and 0:26); lesson content is TBC (1:02); the dance is not a traditional dance and the singers are synthesised (0:16 and 0:00).
- Do not name a cultural consultant. `data/about.json` has `consultant: null`.
- Do not claim user numbers, adoption, or revenue. Business models are possible directions only.
- Do not describe the dancers as depicting any tradition. They are generic animated figures that follow the rhythm (`About.svelte` says the same). The layered outfits are code-built, plain-colour shapes pending cultural review.
- Keep captions on. Judges may watch muted.
- Labels in quotes below are the real UI text from `src/App.svelte`, `src/lib/views/*.svelte` and `data/i18n.json`.
- Record on a laptop with a physical keyboard for the two-hand shots (0:36-0:50 and 0:50-1:02). Record the phone for the offline shot. The Stage shows key badges only for Targets that have a key.

## Shot list

| Time | On-screen action | Voice-over |
|---|---|---|
| 0:00-0:16 | **Hook, live app, 3D Stage in the dark.** Open the installed app in Play mode. The 3D instruments fill the screen. Tap "Tap to start". Play a drum groove on "Engoma / Engalabi". Sparks fly on each hit and a beat light pulses. (Before filming, turn on Background singers in Settings, and on a phone turn on the dancers: both start off.) Hold the shot as the 3D dancers, in layered outfits with a spirit glow, start to dance behind the drum. Let the background singers answer. Caption: "Omubala Studio. Eight Ugandan instruments. Offline." Caption: "Names, tunings, drum values, garment shapes: TBC". | "This is Omubala Studio. Play a drum groove and dancers in layered outfits start to dance behind you, walk around, pause, turn, and a small chorus answers. Eight traditional Ugandan instruments, on a basic phone, with no internet. The singers are synthesised. The names, tunings, drum sound values and garment shapes are all TBC until Ugandan musicians review them." |
| 0:16-0:26 | **Settings drawer.** Tap the gear button "Settings". Show, in order: "Dancers" with "Off", "Lead pair", "Full group" (tap "Full group", more dancers appear); "Who dances" with "Both", "Male", "Female" (tap "Female"); "Background singers"; "Motion" ("System default" / "Reduce"); "Language"; "Battery saver". Press Escape to close. | "The gear opens settings. Dancers off, a lead pair, or the full group. Choose who dances: both, male or female. Then singers, motion, language and battery saver. The dance is not a traditional dance. It is a generic figure that follows the rhythm." |
| 0:26-0:36 | **3D instruments.** In the "Instruments" list, tap each button in turn and play one or two notes on each: "Engoma / Engalabi" (Drum), "Amadinda / Embaire" (Xylophone), "Endere" (Flute), "Adungu" (Arched harp), "Akogo" (Thumb piano), "Enkwanzi" (Panpipe), "Ensaasi" (Shaker), "Endingidi" (Bowed tube fiddle). Inactive buttons are grayscale. Caption each name with its English subtitle and a "TBC" tag. | "Engoma, amadinda and embaire, endere, adungu, akogo, enkwanzi, ensaasi and endingidi. Every sound is synthesised on the phone with the Web Audio API, with no audio files." |
| 0:36-0:50 | **Two-hand keyboard play.** Select one instrument. Zoom on the key badges on the Stage. Play with both hands, naming the keys as you press them. Left hand: `1`-`5`, `Q`-`T`, `A`-`G`, `Z`-`B`. Right hand: `6`-`0`, `Y`-`P`, `H`-`;`, `N`-`/`. Optional overlay: "tap-to-sound latency [__] ms, measured on [device]". | "Plug in a keyboard and both hands play. Each target shows its key. Left hand has one to five, Q to T, A to G, and Z to B. Right hand has six to zero, Y to P, H to semicolon, and N to slash. Measured tap-to-sound latency on this phone: [__] milliseconds." |
| 0:50-1:02 | **Up to 3 instruments at once, and the limit.** Tap "Engoma / Engalabi", "Amadinda / Embaire" and "Adungu" so all three show on the Stage. Play across them with both hands. Tap a fourth button. A pill message appears under the picker: "You can play up to 3 instruments at once". | "Pick up to three instruments at once. Each gets its own block of keys. Try a fourth and the app tells you: you can play up to three instruments at once." |
| 1:02-1:22 | **Learn mode.** Tap "Learn". Show the lesson list and point at the "TBC" badge on a lesson card. Pick an instrument filter, choose a "Starter" lesson at "Very slow" speed and tap "Start". Only that instrument's keys play and the next note glows on the 3D instrument. Show "Get ready… 3", the metronome dot, the "Next: …" label and the highlighted pad. Play along. "perfect", "good" and "miss" feedback appears. End on the "Result" panel: "Perfect N · Good N · Miss N (of N)". | "Learn mode shows which note is next on the real instrument, keeps a beat, and grades each hit as perfect, good or miss. A teacher with no instruments can run a practice session. The lesson content is TBC until a Ugandan musician has reviewed it." |
| 1:22-1:34 | **Record, then share or download.** Go back to "Play". Tap "Record", play about 5 seconds, tap it again to stop. Tap "Play": the instruments light up and play your notes back; the button becomes "Pause". Open "More", choose Loop, press "Record layer", play along after the count-in, record a second layer, mute one, then Export. Tap "Download" in the main bar to save the take (the file name has the date and time), or use Share in the Take tab. | "Record a take and watch the instruments play it back, then build a two-layer loop and export it. The recording is made on the device. Nothing is uploaded by the app." |
| 1:34-1:42 | **Offline.** Turn on airplane mode (show the status bar). Reload the app. It loads and still plays, dancers included. | "Airplane mode on, reload. It still loads and plays, because it is an installed PWA with an offline cache." |
| 1:42-1:52 | **Reduced motion.** Turn on the OS reduce-motion setting and return to the app without reloading (or choose "Reduce" under "Motion" in "Settings"). Play the groove. The dancers stand still and the spirit glow brightens and fades with the groove energy. Pulses and sparks stop. | "With reduce motion on, the dancers stand still. The glow follows the energy of the playing instead." |
| 1:52-2:07 | **About.** Tap "About". Scroll: "Credits" (Quaternius, dancer models and animations, CC0), "Under review" list of TBC data including the dancer garments line (layered outfits), the "tuning under review" badges, "Future work" list (not playable yet), "Privacy". | "The About screen credits Quaternius for the dancer models and animations, and credits the tradition. It lists what is still TBC, including the kanzu and gomesi garment shapes. Future instruments are future work only. No accounts, no analytics." |
| 2:07-2:40 | **Kiro tour (screen capture, about 4 s each).** 1) `.kiro/specs/omuziki-studio/` with `requirements.md`, `design.md`, `tasks.md`. 2) `.kiro/steering/` with `product.md`, `tech.md`, `structure.md`, `culture-and-ethics.md`. 3) `.kiro/hooks/`, six hooks: `a11y-on-svelte-save`, `budget-on-package-change`, `test-on-lib-save`, `validate-data-on-save`, `update-docs-on-task-done`, `devpost-submission-sync`. 4) `.kiro/agents/cultural-data-reviewer.json`. 5) `src/lib` listing showing the `*.pNN.test.ts` property test files. 6) Terminal: `npm run test` finishing with the real pass count (351 tests in 115 files when last run; re-run before filming). 7) Devpost MCP server call in the Kiro panel. | "Built with Kiro. A spec drove the work, and steering files keep the cultural rules in every session. Six hooks run accessibility, budget, tests and data checks on save, update the docs after a task, and sync the Devpost submission. A custom agent reviews the data for unverified claims. Property-based tests cover the sound engine, lessons, recorder and picker. Here is the real test run, and the Devpost MCP server." |
| 2:40-2:45 | **End card.** Logo, repo URL, live URL. | "Omubala Studio. Play your heritage." |

Total runtime: 2:45 (hard limit under 3:00, so 15 s of slack). Previous version was also 2:45; the new hook (+1 s) and settings shot (+10 s) were paid for by merging the singers-toggle shot into the drawer, and by trimming instruments, two-hand keys, 3-instrument, Learn, record, offline, reduced-motion, About and Kiro shots. If you run over, trim the Kiro tour first, then the offline shot.

## Before you record

- [ ] Run `npm run test` and `npm run build`, and note the real numbers to show.
- [ ] Measure latency and bundle size on the reference phone. Replace each `[__]`.
- [ ] Install the PWA and open it once online so the offline cache is filled.
- [ ] Check Arrange (Settings, Layout) with a mouse and with touch, including dragging a dancer.
- [ ] Check the dancers' hems (lower legs visible, nothing through the cloth), the turning, and the shaking waist attire.
- [ ] Listen to shaker, endingidi, xylophone and the chorus on phone speakers before filming.
- [ ] Confirm the picker, gear "Settings" drawer labels, recording bar, lesson list and About labels match the table above.
- [ ] Check on the real device that the dancers start to dance with the groove, sparks and beat light show, and the singers answer. If they do not, change the 0:00 shot to what actually happens.
- [ ] Check the dancers wear the tunic-and-wrap and gomesi-shape outfits with the raffia and pelt, and the "Who dances" choices (Male, Female) change the dancers shown.
- [ ] Check reduced motion: dancers stand still, glow follows energy.
- [ ] Check the key badges on the 3D Stage match the keys named at 0:36. The keys are assigned per active set size (`src/lib/keymap.ts`), so pick one instrument for that shot.
- [ ] If the 3D Stage is unstable on the day, record the 2D Fallback_View (glow dancer instead of 3D dancers) and say so on camera.
- [ ] Use the phone's screen recorder for phone shots. Record the voice-over afterwards for clean audio.
- [ ] Upload as public on YouTube and paste the link into the Devpost form.

## Do not say

- Any claim about tunings, rhythms, repertoire, garments or history being authentic or traditional-accurate.
- That the dance is a traditional dance, that the singers sing a traditional song, or that the dancers depict a tradition.
- The name of a consultant or institution that has not confirmed in writing.
- User counts, school adoption, or income claims.
- Any named third-party product beyond Kiro, Devpost, Quaternius (credit only) and the web platform features you show.

## Added shots: replay and loops (check against the real app before filming)
- Record a Take: press Record, play a few notes on two instruments, press Stop. Press Play and watch the instruments light up and sound as played.
- Pause and resume: press Pause during the replay, then Play, and note it continues from the same place.
- Build a loop: open More, choose Loop, set a tempo, press Record layer, play along after the count-in. Record a second layer on another instrument.
- Mute one layer, then Export the mix and show the file.
- Say only what the app does. Tempo and bar choices are app limits, not traditional rhythms.
