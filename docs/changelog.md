# Changelog

Everything built, in the order it happened. All instrument, tuning, lesson, attire and dance values are TBC unless stated. Numbers (tests, sizes) are from the last run, not from each step.

## Iteration 1: base app
Svelte 5 + TypeScript + Vite PWA. Synthesised drums (modal model), xylophone, flute, adungu, akogo, enkwanzi with a 16-voice limit; 3D Stage with a 2D fallback; Learn Mode with timing windows (60 and 150 ms); record, share and download; English and Luganda labels (Luganda TBC); About screen with credits and the TBC list; budget check script; hooks, steering, custom agent.

## Iteration 2: playing together
Two-hand keyboard keymap, up to 3 instruments at once, four drums, drum sound finetuned (six modes, centre and edge, stone rattle), ghost dancer and background singers that answer the drums, groove analysis.

## Iteration 3: dancers and playful stage
Quaternius CC0 dancer models and clips (691 KB), garments built in code, camera framing so instruments fill the stage, sparks, ripples and beat light, Settings drawer (dancers, who dances, singers, motion, language, battery saver), Devpost sync hook, Devpost draft.

## Iteration 4: phone layout and Arrange
Compact 100dvh layout with chip picker and one-row record bar, size floors so instruments do not shrink, adungu with thin strings that vibrate, Arrange mode (drag, rotate, orbit, zoom) saved in settings.

## Iteration 5: takes, transport, loops
Record a take and replay it through the instruments (lights follow), Play becomes Pause, Stop, Space toggle, lookahead scheduler, loop composer (tempo 60 to 180, 1, 2 or 4 bars, count-in, click outside the master output, up to 8 layers, quantize, mute, delete, export), loop saved on the device. Properties 60 to 76.

## Iteration 6 (since then, in the order asked)
- **Console fix.** A prop named `state` made Svelte read `$state` as a store (`store_invalid_shape`). Renamed to `snap`.
- **Arrange, second pass.** Mouse support (left-drag move, right-drag rotate, wheel zoom, hover cursor), dancers can be moved and are saved, clearer UI (banner, rings, selection chip, Done button), then moved into Settings under Layout and styled like the other buttons. Labels refit after the camera moves.
- **Ensaasi** added (three gourd shakers, synthesised seed shake). First version was silent because the engine switch lacked its case; fixed and tested. Sound later rebuilt as a push and a lighter return of 60 randomly timed seed strikes with a sandy rustle.
- **Endingidi** added (six finger positions, held bowed string). Sound finetuned three times: gourd body bands, rosin noise, exponential slides, scoops, brisk and sustained strokes, bow changes. Property 87.
- **Xylophone** rebuilt as a dry mallet strike on hardwood (clack, thud, short free-bar partials).
- **Lessons.** 15 lessons (a starter and a longer practice lesson per instrument), instrument filter, Starter or Practice badge, "Very slow" default speed, 3 s lead-in, the real instrument shown and lit, keys limited to the lesson instrument.
- **Skins.** Cowhide (engoma, adungu, endingidi), reptile-style (engalabi), hardwood bars on banana-stem supports. Drawn in code; no downloaded images.
- **Dance.** Beat-reactive overlay from tempo and intensity (pace blend, joint limits, counter-rotating torso, low steps), walking, pauses, turning round, female hip shake that drives the waist attire. Properties 77 to 83, 86.
- **Outfits.** Gomesi-shape dress with sash and tails; tunic and wrap with band and knot; raffia skirt (red and yellow strands); goat pelt (leather and black and white hair); pleated folds that travel with the hips; woven and striped textures with bump maps; skin grain; leg skin removed above the lower legs so feet show under the hem and nothing shows through the cloth. Properties 82 and 84.
- **Camera.** Frame now includes the dancers.
- **Picker.** Inactive instruments in grayscale; the "up to 3" warning is a pill toast; its icon had no size and filled the screen, now fixed.
- **Background singers.** A chorus of five different synthesised voices (about a third men), up to 90 ms apart, with scoop, drift, vibrato and breath. Property 85.
- **Docs.** README, Devpost draft, demo script, performance, kiro usage, checklist, blog and social drafts, instrument notes, this changelog; spec Iteration 6 (Requirements 26 to 32).
- **Downloads.** Every saved or shared recording now has a local date and time in its name, for example `omubala-take-20261204-090507.webm` (take) and `omubala-loop-...` (loop export). A Download button now sits in the main record row as soon as a take has audio, and saves the file straight to the device (Share stays in the More panel).
- **Rename.** The app is now Omubala Studio (title, install name, About, docs). Storage keys, the spec folder and property tags keep `omuziki` so saved settings keep working.

## Not done
Phone test and measurements, a named cultural consultant, user feedback, final video, a custom MCP server, Powers, recorded samples (none, by design), real PBR or fur-card assets, a cloth simulation.

## Mobile performance scaling
Added `stage/quality.ts`: one quality profile (low, mid, high) from the device tier, pixel ratio, battery saver, Save-Data and measured slowness. It sets the pixel ratio (and a pixel budget), shadows, dancer count, skirt fold detail, raffia and pelt counts, cloth update rate and sparks. The Stage steps down by itself if frames are slow. Page settings for phones were added (safe areas, no double-tap zoom, no pull-to-refresh). Properties 88 and 89. Not yet measured on real phones.

## Mobile layout, cheaper phones, new defaults
- **Narrow screens.** Record bar buttons are icons (record, play or pause, stop, download, more); the words stay as tooltips and for screen readers, and status messages float above the bar. Inactive instrument chips show only their icon; active ones show the name, cut short if long. The Settings drawer fits the screen and scrolls inside. Lesson filters scroll sideways and long notes are cut to two lines.
- **Cheaper on weaker phones.** The quality profile also sets the frame cap (30 fps at low), turns off cloth lighting recalculation (mid and low), updates cloth every 4th frame at low, and limits sound voices (8, 12 or 16) and chorus size (2, 3 or 5).
- **Automatic 2D view.** If the lowest 3D level is still too slow (average frame over 1.6 times the frame budget for 90 running frames, 3 s after the last quality change), the app switches to the 2D view for the session and says "Switched to the simple view to keep it smooth". Property 90.
- **Defaults.** Background singers are off by default on every device. Phones (touch as the main input and a short side under 700 px) start with the dancers off. A saved choice always wins, so anyone who already turned them on keeps them on.

## Arrange dial, note stickers, small screens, full Luganda drafts
- **Arrange dial.** One round on-stage control in Arrange mode (`ArrangeDial.svelte`, `stage/dial.ts`): rotate left and right, zoom in and out, a move pad, orbit four ways, and a row for previous, next, reset and done. Drag the dial's ring to turn the selected instrument freely; it snaps to 15 degrees on release. Rotation is disabled for dancers. Every button is at least 44 px; the dial is 208 x 260 px and avoids the selected item.
- **Note stickers.** Target labels are now approximate note names (for example ≈C4) from each target's frequency, drum zone glyphs and a shaker glyph, with the keyboard key as a small badge only when a mouse or trackpad is the main pointer. Labels are drawn upright in screen space whatever the instrument's rotation, sized to the target, merged or hidden when too small, never overlapping, and never block touches (`stage/notation.ts`, `stage/label-layout.ts`).
- **Small screens.** On screens 320 to 700 px wide, a zoom-assist button appears when a target is under 44 px (`stage/small-screen.ts`).
- **Language.** Why LG used to change almost nothing: the Luganda table held about eight keys, and many components had English written straight into the markup. Now every UI string of Learn, About, Settings, the record bar and panels, the stage, the picker, the 2D view and the app shell reads from `data/i18n.json`, and every English key (202) has a Luganda draft marked TBC. The page `lang` follows the language. Instrument buttons show the local name on top and the English name below when a language other than English is chosen. About shows a note that the Luganda text is a draft.
- Spec: `.kiro/specs/arrange-dial-notation-i18n` with 20 properties. Tests: 448 in 146 files. Shell 63.3 KB of 150, 3D chunk 233.5 KB of 250.

- **Dial and arrange UI, second pass.** The dial is now one circle (248 px) with every control inside it: a move pad around a centre rotate mark, and a ring of 12 icon buttons (zoom, orbit, rotate, previous, next, reset, done). Drag anywhere on the disc to turn the selected item. The arrange banner and help line are replaced by a small "Arrange" tag with an info button that opens the help on demand. A new setting, "Note names on instruments", turns the note stickers on or off (on by default).

## Unreleased
- Notation modes (letters, solfege, both, off); key guides always on fine-pointer devices; responsive text and dial; Play only when something exists; Song timeline (clips of takes/loops, export); human-like singer voices (glottal pulse, jitter, shimmer, vowel glide); dancers phase-lock to the last hit; lessons slowed to at least 800 ms between notes (TBC).
- Notation picker is a custom dropdown (example pill + name) with six types incl. numbers and sargam (teaching aids, TBC); instruments scaled to relative real-life widths (TBC).
- Real-life relative widths updated (xylophone 1, drums 0.62, adungu 0.48, endere 0.38 on a slight diagonal, endingidi 0.28, enkwanzi 0.24, akogo 0.22, ensaasi 0.18; TBC). Invisible 48 px touch colliders, smallest nested collider wins, Arrange picks via colliders, camera eases in so the smallest key reaches tap size.
- Metric scene (1 unit = 1 m): xylophone 1.50 m, drums 0.98 m (0.65-1.07 m tall), adungu 0.70 x 1.00 m, endere 0.55 m, endingidi 0.35 x 0.65 m (slanted), enkwanzi 0.32 m, akogo 0.25 m, ensaasi 0.22 m (TBC). Dancers 1.72 m, first row 5 m behind, camera FOV 50, pitch 20; shadow area covers the dancer line.
- Camera frames the instruments first (pitch 14), then lifts its aim and only dollies back as needed to keep the dancer line in view; fog starts past the dancers.
- Stage fit on all devices: one closed-form camera fit over every instrument corner and every dancer's wander and head extent (no search). Dancer gap now depends on screen shape: 3 m on tall screens down to 1.5 m on wide ones (TBC). Dragging a dancer re-frames the camera. No more automatic zoom-in that could crop the scene. Arrange area widened to 6 m so three 1.5 m instruments always fit. `npm run screenshots` captures 5 viewports x 2 scenarios into docs/screenshots.
