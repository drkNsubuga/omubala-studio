# Demo video script (target 2:45, hard limit under 3:00)

Devpost limit: under 3 minutes, public on YouTube. Judges may watch only the start, so the hook and the live app come first and the `.kiro` tour comes last.

## Ground rules

- No copyrighted music. Every sound in the video is synthesised live by the app. Do not put a music bed under the voice-over.
- Fill every `[__]` with a number you measured on the device. Do not estimate. If you have no measurement, delete the sentence.
- All instrument names, tunings, lessons and Luganda strings are TBC until reviewed by Ugandan musicians or a cultural institution. Say so on camera (0:50 and 2:00).
- Do not name a cultural consultant. `data/about.json` has `consultant: null`.
- Do not claim user numbers, adoption, or revenue. Business models are possible directions only.
- Keep captions on. Judges may watch muted.
- Labels in quotes below are the real UI text from `src/App.svelte`, `src/lib/views/*.svelte` and `data/i18n.json`.

## Shot list

| Time | On-screen action | Voice-over |
|---|---|---|
| 0:00-0:12 | **Hook, live app.** Phone, app already installed. Tap "Tap to start". A drum pad glows and sounds immediately. Caption: "Omuziki Studio. Six Ugandan instruments. Offline." | "This is Omuziki Studio. Six traditional Ugandan instruments you can play, learn and record on a basic phone, with no internet." |
| 0:12-0:40 | **Picker.** In Play mode, tap each button in the "Instruments" list in turn and play two or three notes on each: "Engoma" (Drum), "Amadinda / Embaire" (Xylophone), "Endere" (Flute), "Adungu" (Arched harp), "Akogo" (Thumb piano), "Enkwanzi" (Panpipe). Caption each name with its English subtitle. | "Engoma, amadinda and embaire, endere, adungu, akogo, enkwanzi. Every sound is synthesised on the phone with the Web Audio API. There are no audio files and no recordings of any musician." |
| 0:40-0:55 | **Multi-touch drums.** Select "Engoma". Hit two or more pads at once with different fingers. Optional overlay: "tap-to-sound latency [__] ms, measured on [device]". | "Multi-touch works, so you can play a drum pattern with both hands. Measured tap-to-sound latency on this phone: [__] milliseconds." |
| 0:55-1:30 | **Learn mode.** Tap "Learn". Show the lesson list; point at the "TBC" badge on a lesson card. Tap "Start" on one lesson. Show "Get ready… 3", the metronome dot, the "Next: …" label and the highlighted pad. Play along. "perfect", "good" and "miss" feedback appears. End on the "Result" panel: "Perfect N · Good N · Miss N (of N)". Tap "Retry" briefly. | "Learn mode shows which pad is next, keeps a beat, and grades each hit as perfect, good or miss. A teacher with no instruments can still run a practice session. The lesson rhythms are marked TBC until a Ugandan musician has reviewed them." |
| 1:30-1:50 | **Record, then share or download.** Go to the "Play" mode button, select an instrument, tap "Record" in the recording bar (label changes to "Stop recording"), play about 8 seconds, tap "Stop recording". Tap the recording bar's "Play" to hear it back. Tap "Share" (phone share sheet) and then "Download". Status line shows "Shared" or "Downloaded". | "Record a loop, play it back, then share it or download the file. The recording is made on the device. Nothing is uploaded by the app." |
| 1:50-2:05 | **Offline.** Turn on airplane mode (show the status bar). Reload the app. It loads and still plays. | "Turn on airplane mode and reload. The app still loads and plays, because it is installed as a PWA with an offline cache." |
| 2:05-2:15 | **Reduced motion.** Turn on the OS reduce-motion setting. Return to the app without reloading; glow pulses stop and hits show a colour change instead. | "If the phone is set to reduce motion, the app switches to a static presentation straight away." |
| 2:15-2:30 | **About.** Tap "About". Scroll: "Under review" list of TBC data, the "tuning under review" badges, "Future work" list (not playable yet), "Privacy". | "The About screen credits the tradition and lists what is still TBC. Future instruments are listed as future work only. No accounts, no analytics." |
| 2:30-2:55 | **Kiro tour (screen capture, about 5 s each).** 1) `.kiro/specs/omuziki-studio/` with `requirements.md`, `design.md`, `tasks.md`. 2) `.kiro/steering/` with `product.md`, `tech.md`, `structure.md`, `culture-and-ethics.md`. 3) `.kiro/hooks/` (four hooks: a11y on Svelte save, budget on package.json change, tests on `src/lib` save, data validation on save). 4) `.kiro/agents/cultural-data-reviewer.json`. 5) `src/lib` listing showing the `*.pNN.test.ts` property test files. 6) Terminal: `npm run test` finishing with the real pass count. 7) Kiro chat or MCP panel with the Devpost MCP server (for example the key dates call). | "Built with Kiro. A spec drove the work. Steering files keep the cultural rules in every session. Hooks run tests, budget and data checks on save. A custom agent reviews the data for unverified claims. Property-based tests cover the sound engine, lessons, recorder and picker, and here is the test run. The Devpost MCP server supplied the submission details." |
| 2:55-2:58 | **End card.** Logo, repo URL, live URL. | "Omuziki Studio. Play your heritage." |

Total runtime: about 2:58 at the longest. Rehearse to 2:45 and trim the Kiro tour first if you run over.

## Before you record

- [ ] Run `npm run test` and `npm run build`, and note the real numbers to show.
- [ ] Measure latency and bundle size on the reference phone. Replace each `[__]`.
- [ ] Install the PWA and open it once online so the offline cache is filled.
- [ ] Confirm the lesson list, About screen and picker labels match the table above.
- [ ] If the 3D Stage is unstable on the day, record the 2D Fallback_View and say so on camera.
- [ ] Use the phone's screen recorder. Record the voice-over afterwards for clean audio.
- [ ] Upload as public on YouTube and paste the link into the Devpost form.

## Do not say

- Any claim about tunings, rhythms, repertoire or history being authentic or traditional-accurate.
- The name of a consultant or institution that has not confirmed in writing.
- User counts, school adoption, or income claims.
- Any named third-party product beyond Kiro, Devpost and the web platform features you show.
