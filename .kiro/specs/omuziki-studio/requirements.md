# Requirements Document

## Introduction

Omuziki Studio is an offline-capable Progressive Web App where users play six traditional Ugandan instruments (drums, xylophone, flute, adungu, akogo, enkwanzi), follow short guided lessons, and record and share their playing. It is entered in the Kiroween 2026 Resurrection category, reviving traditional instruments in a digital form. Per Devpost `get_key_dates`, the submission deadline is 2026-12-04T22:00:00Z (2:00 PM Pacific Time), and the hackathon is currently in the `submissions_open` phase. All cultural data (instrument names, sizes, tunings, lesson patterns, Luganda labels) is marked TBC until confirmed by cultural reviewers. Endongo, endingidi, ennanga, sekitulege, ensaasi/endege, and agwara/amakondeere are future work, listed on the About screen only. Ensemble mode (two devices) and recorded samples are stretch items and are out of the core scope.

A later iteration adds physically informed drum synthesis including a distinct engalabi (Requirement 10), two-hand keyboard play (Requirement 11), multi-instrument play on one device (Requirement 12), groove-driven Ghost_Dancer and Background_Singers (Requirement 13), and a three.js Stage with procedurally modelled instruments (Requirement 14). Drum design draws on [Wikipedia: Ugandan traditional musical instruments](https://en.wikipedia.org/wiki/Ugandan_traditional_musical_instruments) (engoma: single-headed, cowhide skin, struck with a curved stick or hands, some containing a rattling stone) and [Wikipedia: Engalabi](https://en.wikipedia.org/wiki/Engalabi) (long cylindrical drum, reptile skin), plus the standard inharmonic mode ratios of an ideal circular membrane. All derived synthesis parameters are TBC.

A third iteration, based on feedback from the running app (instruments rendered small in the middle of a large empty floor, and a stick-figure dancer), adds realistic rigged 3D dancers (Requirement 15), a build-time pipeline and licence record for the character assets (Requirement 16), larger instruments with a more playful interface (Requirement 17), and a hook that keeps the Devpost submission draft in step with the project (Requirement 18). The characters and clips come from the Quaternius "Universal Base Characters" and "Universal Animation Library" packs, which the project owner has chosen on the basis that they are released under CC0; the licence text shipped with the assets is the authority for that claim and is copied into the repository (Requirement 16.8). This iteration amends Requirements 1.1, 6.1, 7.7, 13.2, 13.3, 13.4, 13.9, 14.2, 14.6, and 14.9 (marked "amended" below).

## Glossary

- **Studio**: The Omuziki Studio web application.
- **Instrument_Picker**: The control used to select which Core_Instrument the Stage displays.
- **Stage**: The interactive view showing the selected instrument and its targets.
- **Target**: A tappable element of an instrument (drum skin zone, xylophone key, flute hole, adungu string, akogo tine, or enkwanzi pipe).
- **Adungu**: An arched harp whose strings are plucked; each string is a Target.
- **Akogo**: A thumb piano (also called akalimba or sansa) whose plucked tines are Targets.
- **Enkwanzi**: A panpipe of tuned pipes; each pipe is a Target that is held to sustain its note, like the flute.
- **Core_Instrument**: One of the six instruments in core scope: drums, xylophone, flute, adungu, akogo, enkwanzi.
- **Future_Instrument**: An instrument from `notes.md` outside core scope: endongo, endingidi, ennanga, sekitulege, ensaasi/endege, or agwara/amakondeere.
- **Sound_Engine**: The Web Audio component that synthesizes and plays instrument sounds.
- **Learn_Mode**: The guided lesson feature.
- **Lesson**: A JSON-defined pattern of timed events, each naming a beat and a Target.
- **Recorder**: The component that captures the Sound_Engine master output.
- **Fallback_View**: The 2D layout used when 3D rendering is unavailable.
- **Tuning_Data**: The file `data/tunings.json` holding pitches and names per instrument.
- **TBC**: "To be confirmed"; a data status marking content not yet validated by cultural reviewers.
- **Budget**: The size and performance limits defined in `steering/tech.md`.
- **Reference_Device**: The mid-range Android phone named in `steering/tech.md`.
- **Modal_Synthesis**: Sound generation as a sum of decaying sinusoidal partials (modes), each with its own frequency ratio, amplitude, and decay time.
- **Membrane_Ratios**: The partial frequency ratios of an ideal uniform circular membrane, approximately 1, 1.59, 2.14, 2.30, 2.65, and 2.92 (Bessel-zero ratios); a physical model reference, not a claim about any specific engoma or engalabi.
- **Engalabi**: A long cylindrical drum with a reptile skin, modelled as a distinct drum Target set with a brighter, longer, higher timbre than the engoma; all values TBC.
- **Rattle_Layer**: An optional synthesised noise-grain layer on the engoma imitating a stone rattling inside the drum.
- **Synthesis_Parameters**: Drum modal data (ratios, amplitudes, decays, rattle settings) stored in `data/` with status "TBC".
- **Hand_Zone**: The left-hand keys (left half of the keyboard) or right-hand keys (right half) assigned to Targets.
- **Key_Label**: The visible keyboard key shown on a Target.
- **Active_Set**: The 1 to 3 instruments the user has selected to show and play at the same time.
- **Keyboard_Zone**: The portion of the keyboard assigned to one instrument in the Active_Set.
- **Groove_Analyzer**: The component that derives tempo (beats per minute) and energy (0 to 1) from recent hits.
- **Ghost_Dancer**: The dancer feature as a whole: glowing, translucent, generic humanoid figures with no costume, mask, or ritual imagery, shown behind the instruments and animated by the Groove_Analyzer output. It is realised as Dancer_Characters in the 3D Stage and as the Silhouette_Dancer elsewhere (Requirement 15).
- **Background_Singers**: Synthesised wordless "ooh" and "aah" voices that answer the drum groove; they sing no lyrics and represent no traditional song.
- **Singer_Budget**: The separate small voice allowance reserved for Background_Singers, independent of the maximum voice count in `steering/tech.md`.
- **Procedural_Model**: An instrument 3D model built in code from geometry (lathe, extrude, primitives) and generated textures, with no downloaded model or texture files.
- **Hit_Ray**: A raycast from a touch or pointer position into the 3D scene used to find the touched Target mesh.
- **Dancer_Character**: A rigged, skinned 3D humanoid (male or female) rendered inside the three.js Stage behind the instruments and animated by Dance_Clips.
- **Lead_Pair**: One male and one female Dancer_Character.
- **Dancer_Group**: A total of 3 or 4 Dancer_Characters, made from the Lead_Pair models reused with different Dance_Clips and phase offsets.
- **Dancer_Settings**: The persisted preference record with a `mode` of Off, Lead_Pair, or Full group, and a `who` of male, female, or both.
- **Settings_Store**: The browser `localStorage` entry that holds Dancer_Settings and the other Settings_Drawer preferences, on the device only.
- **Dance_Clip**: A named animation clip in `dancers-anims.glb`, tagged with a role (idle, step, or dance) and an intensity from 0 (calm) to 1 (lively).
- **Spirit_Material**: The translucent Dancer_Character material with a dark base, the base colour texture, and an emissive fresnel rim glow.
- **Dancer_Garment**: A garment built in code from geometry and attached to a Dancer_Character's bones: a kanzu shape (long plain ankle-length robe) for male characters or a gomesi shape (floor-length dress with raised puffed shoulders and a plain sash) for female characters, in a single plain colour, drawn with the Spirit_Material glow; shapes, colours, and names are TBC.
- **Dancer_Assets**: The files `public/models/dancer-male.glb`, `dancer-female.glb`, `dancers-anims.glb`, and `LICENSE-quaternius.txt`.
- **Silhouette_Dancer**: The 2D canvas dancer drawn as a filled, rounded silhouette, used in the Fallback_View, on the lowest device tier, and when Dancer_Assets fail to load.
- **Quaternius_Packs**: The Quaternius "Universal Base Characters" (Standard) and "Universal Animation Library" (UAL1) packs, the source of the Dancer_Assets.
- **Camera_Frame**: The camera position, target, and field of view computed from the instruments' bounding box and the canvas aspect ratio.
- **Stage_Platform**: The low raised platform under the instruments that replaces the large empty floor.
- **Beat_Light**: A Stage light whose intensity pulses with the tempo reported by the Groove_Analyzer.
- **Hit_Spark**: A short-lived particle or ripple emitted at a Target when it is hit.
- **Settings_Drawer**: The single panel that holds dancer, singer, motion, language, and battery-saver settings.
- **Instrument_Card**: A button in the Instrument_Picker showing an icon or mini silhouette, the instrument name, and its English subtitle.
- **Frame_Cap**: The maximum render rate of the Stage while the render loop runs: 60 fps by default, and 30 fps in battery-saver mode, when the device is measured slow, or while the Groove_Analyzer energy is below 0.08.

## Requirements

### Requirement 1: Instrument stage

**User Story:** As a learner, I want to tap an instrument on screen, so that I can play it like the real thing.

#### Acceptance Criteria

1. WHEN the Studio loads, THE Studio SHALL display the 2D shell within 2 seconds on the Reference_Device and lazy-load the 3D Stage afterwards, and THE Studio SHALL load the Dancer_Assets only as specified in Requirement 16.9 (amended).
2. WHEN a user taps a Target, THE Stage SHALL animate the Target and THE Sound_Engine SHALL play the matching sound.
3. WHEN a user touches multiple Targets simultaneously, THE Sound_Engine SHALL play the sound of each touched Target.
4. WHEN a user selects another instrument, THE Stage SHALL display it within 300 ms without reloading the page.
5. IF WebGL is unavailable, THEN THE Studio SHALL display the Fallback_View with the same Targets and sounds.
6. WHERE the device is classified in the lowest quality tier, THE Studio SHALL display the Fallback_View.

### Requirement 2: Instruments

**User Story:** As a user, I want distinct, accurate instruments, so that I learn the real tradition.

#### Acceptance Criteria

1. THE Studio SHALL provide at least 4 drums of different pitch, three engoma and one engalabi, each with a centre zone and an edge zone.
2. THE Studio SHALL provide a xylophone whose key count and pitches are read from the Tuning_Data.
3. THE Studio SHALL provide a flute with finger-hole Targets.
4. WHILE a flute hole Target is held, THE Sound_Engine SHALL sustain the flute note.
5. WHEN a Tuning_Data entry has status "TBC", THE Studio SHALL display a "tuning under review" badge on the About screen.
6. WHEN the Tuning_Data file is edited, THE Studio SHALL reflect the new values for the xylophone, adungu, akogo, and enkwanzi after rebuild without source code changes.
7. IF the xylophone entry in the Tuning_Data has fewer than 8 keys or more than 49 keys, THEN THE Studio SHALL reject that entry as invalid and report the instrument identifier and the key count found.
8. THE Studio SHALL provide an adungu whose string Targets and pitches are read from the Tuning_Data.
9. THE Studio SHALL provide an akogo whose tine Targets and pitches are read from the Tuning_Data.
10. THE Studio SHALL provide an enkwanzi whose pipe Targets and pitches are read from the Tuning_Data.
11. WHILE an enkwanzi pipe Target is held, THE Sound_Engine SHALL sustain the pipe note.
12. THE Studio SHALL label the drums "engoma" and "engalabi", the xylophone "amadinda" and "embaire", and the flute "endere", each marked TBC.
13. THE Studio SHALL label the three added instruments "adungu", "akogo", and "enkwanzi", each marked TBC.
14. IF the xylophone entry in the Tuning_Data is rejected as invalid under criterion 7, THEN THE Studio SHALL start with the other five Core_Instruments playable, mark the xylophone as disabled in the Instrument_Picker, and display the rejection reason, and THE Studio SHALL apply no substitute xylophone tuning.

### Requirement 3: Sound engine

**User Story:** As a player, I want immediate, expressive sound, so that playing feels natural.

#### Acceptance Criteria

1. THE Sound_Engine SHALL synthesize the sounds of all six Core_Instruments, including the plucked adungu strings and akogo tines, without downloading audio files.
2. WHEN a Target is hit, THE Sound_Engine SHALL start sound within 50 ms on the Reference_Device, and the measured value SHALL be reported in the docs.
3. WHEN a drum hit position is available, THE Sound_Engine SHALL differentiate centre and edge timbre as specified in Requirement 10.
4. WHEN the active voice count exceeds the maximum in `steering/tech.md`, THE Sound_Engine SHALL stop the oldest voice with a release fade.
5. IF the browser has suspended the audio context, THEN THE Studio SHALL show a "Tap to start" prompt and resume audio on the next user gesture.

### Requirement 4: Learn mode

**User Story:** As a teacher, I want short guided lessons, so that students can practise without a teacher present.

#### Acceptance Criteria

1. THE Learn_Mode SHALL load each Lesson from a JSON file defining timed events.
2. THE Studio SHALL ship 6 Lessons, one each for drum, xylophone, flute, adungu, akogo, and enkwanzi, each marked TBC.
3. WHEN a Lesson starts, THE Learn_Mode SHALL highlight each upcoming Target in time with a metronome pulse and show progress.
4. WHEN a user hits a Target, THE Learn_Mode SHALL classify the timing as perfect, good, or miss against the tolerance windows defined in the design.
5. WHEN a Lesson ends, THE Learn_Mode SHALL display a score summary and a retry option.
6. IF a Lesson file is malformed, THEN THE Learn_Mode SHALL skip that Lesson and display an error message naming the file.

### Requirement 5: Record and share

**User Story:** As a young producer, I want to record and share my playing, so that I can show my work on WhatsApp.

#### Acceptance Criteria

1. WHEN a user starts recording, THE Recorder SHALL capture the Sound_Engine master output.
2. WHEN a user stops recording, THE Recorder SHALL offer play, share, and download actions.
3. WHERE the browser supports sharing files through the Web Share API, THE Recorder SHALL open the native share sheet on share.
4. IF the browser does not support file sharing, THEN THE Recorder SHALL download the recording instead.
5. THE Recorder SHALL keep recordings on the device and send no audio to any server.

### Requirement 6: Offline PWA and performance

**User Story:** As a user with limited mobile data, I want the app to work offline, so that I do not spend data on every visit.

#### Acceptance Criteria

1. WHEN the Studio has loaded once, THE Studio SHALL operate fully offline through a service worker that precaches the app shell, every lazy chunk, and the Dancer_Assets (amended).
2. THE Studio SHALL be installable as a PWA.
3. IF the production build exceeds the Budget, THEN THE build script SHALL exit with a failure status and report the exceeded limit.

### Requirement 7: Language, accessibility, and atmosphere

**User Story:** As a Luganda-speaking or English-speaking user, I want a clear, accessible interface, so that I can use the Studio comfortably.

#### Acceptance Criteria

1. THE Studio SHALL provide English and Luganda interface labels from a dictionary file, with Luganda strings marked TBC.
2. THE Studio SHALL provide an accessible label for every Target.
3. THE Studio SHALL allow every Target to be played with keyboard input in both the Fallback_View and the Stage, using the Hand_Zone mapping in Requirement 11.
4. WHERE the user has set `prefers-reduced-motion`, THE Studio SHALL disable non-essential animation.
5. THE Studio SHALL use a dark Kiroween-themed palette with glowing Target feedback.
6. WHEN the Studio loads, THE Studio SHALL detect the `prefers-reduced-motion` setting, and WHEN that setting changes while the Studio is open, THE Studio SHALL apply the change without a page reload.
7. WHILE `prefers-reduced-motion` is set, THE Studio SHALL display the static presentation, in which Target feedback is a colour change with no motion and no glow pulse, and each Dancer_Character and the Silhouette_Dancer stands still with a soft glow as specified in Requirement 15.14 (amended).

### Requirement 8: Culture, privacy, and claims

**User Story:** As a cultural stakeholder, I want the tradition credited accurately, so that the Studio respects its source.

#### Acceptance Criteria

1. THE Studio SHALL display an About screen crediting the tradition and listing which data is TBC.
2. WHEN a consultant is confirmed, THE About screen SHALL name that consultant.
3. THE Studio SHALL collect no personal data.
4. THE Studio documentation SHALL state only claims that have been verified or are marked TBC.
5. THE About screen SHALL list each Future_Instrument as future work, and THE Studio SHALL provide no playable Stage for any Future_Instrument.

### Requirement 9: Kiro workflow and hackathon deliverables

**User Story:** As the project owner, I want the repository to demonstrate Kiro features and meet submission requirements, so that the entry is complete.

#### Acceptance Criteria

1. THE repository SHALL contain `.kiro/specs/omuziki-studio`, `.kiro/steering`, and `docs/` at the workspace root, and `.gitignore` SHALL NOT exclude `.kiro`.
2. THE repository SHALL NOT contain the duplicate `omuziki-studio-kiro-pack` folder after its useful content is merged.
3. THE project SHALL use Kiro hooks, steering, property-based tests, a custom agent, and MCP servers including Devpost; WHERE a Kiro power applies, THE project SHALL use it.
4. THE docs SHALL include drafts of the bonus items: a blog post, a social media post set, and a demo video script.
5. THE docs SHALL record the submission deadline as 2026-12-04T22:00:00Z, confirmed through Devpost `get_key_dates`.

### Requirement 10: Drum sound realism

**User Story:** As a drummer, I want drums that sound like struck skins, so that engoma and engalabi feel authentic.

#### Acceptance Criteria

1. THE Sound_Engine SHALL synthesise each drum hit using Modal_Synthesis with partial ratios taken from the Synthesis_Parameters, whose default engoma ratios are the Membrane_Ratios.
2. WHEN a drum hit lands on the centre zone, THE Sound_Engine SHALL weight the lowest modes more strongly than when the hit lands on the edge zone.
3. WHEN a drum hit lands on the edge zone, THE Sound_Engine SHALL weight the higher modes more strongly than when the hit lands on the centre zone.
4. WHERE the Rattle_Layer is enabled for an engoma, THE Sound_Engine SHALL add a noise-grain layer to each hit on that engoma.
5. THE Studio SHALL provide the engalabi as a fourth drum with a fundamental frequency higher than every engoma, a brighter mode mix, and a longer decay than the engoma.
6. THE Sound_Engine SHALL synthesise all drum sounds without downloading audio files.
7. THE Studio SHALL store every Synthesis_Parameters entry in `data/` with `"status": "TBC"` and a `// TODO(cultural-review)` marker in the code that reads it.
8. THE docs SHALL list the sources for the Synthesis_Parameters and state that the Membrane_Ratios describe an ideal membrane, not a measured engoma or engalabi.
9. IF a Synthesis_Parameters entry has no partials, or a partial with a non-positive ratio or decay, THEN THE Studio SHALL reject that entry and report the drum identifier.

### Requirement 11: Two-hand keyboard play

**User Story:** As a keyboard player, I want left-hand and right-hand keys, so that I can play an instrument with both hands.

#### Acceptance Criteria

1. THE Studio SHALL assign each Target of an instrument to one key in either the left Hand_Zone or the right Hand_Zone.
2. THE Studio SHALL assign each key to at most one Target within the Active_Set.
3. THE Studio SHALL display the Key_Label on each Target in both the Stage and the Fallback_View.
4. WHEN a user presses an assigned key, THE Studio SHALL play the matching Target exactly as a tap on that Target does.
5. WHILE a sustained Target (flute hole or enkwanzi pipe) is mapped to a held key, THE Sound_Engine SHALL sustain that note until the key is released.
6. WHEN keys in the left Hand_Zone and the right Hand_Zone are pressed together, THE Sound_Engine SHALL play both Targets.
7. WHERE an instrument has more Targets than keys available in its Hand_Zones, THE Studio SHALL leave the surplus Targets without a key and display no Key_Label on them.

### Requirement 12: Multi-instrument play

**User Story:** As a beatmaker, I want several instruments on screen at once, so that I can layer a drum, a xylophone, and a harp on one device.

#### Acceptance Criteria

1. THE Instrument_Picker SHALL allow the user to select between 1 and 3 instruments for the Active_Set.
2. IF the user attempts to select a fourth instrument, THEN THE Instrument_Picker SHALL keep the Active_Set unchanged and display a message stating the limit of 3.
3. WHEN the Active_Set changes, THE Studio SHALL display all instruments in the Active_Set and complete the change within 300 ms.
4. WHEN the Active_Set has more than one instrument, THE Studio SHALL divide the keyboard into one non-overlapping Keyboard_Zone per instrument, each split into left and right Hand_Zones.
5. WHILE the Active_Set contains several instruments, THE Sound_Engine SHALL apply the maximum voice count in `steering/tech.md` across all of them together.
6. WHILE the Active_Set contains several instruments, THE Studio SHALL keep every Target of every instrument playable by touch.
7. THE Studio SHALL exclude Ensemble mode (two devices) from this requirement and from the core scope.

### Requirement 13: Groove spirits

**User Story:** As a player, I want a dancing spirit and backing voices that react to my drumming, so that the Studio feels alive without hiding the instruments.

#### Acceptance Criteria

1. THE Groove_Analyzer SHALL derive tempo and energy from the hits of the most recent 4 seconds.
2. WHILE hits are being played, THE Ghost_Dancer SHALL dance behind the instruments with movement speed following the tempo and movement energy following the Groove_Analyzer energy, as realised for the Dancer_Characters in Requirements 15.8 to 15.10 and for the Silhouette_Dancer in Requirement 15.15 (amended).
3. WHEN no hit has occurred for 3 seconds, THE Ghost_Dancer SHALL fade out within 2 seconds, for both the Dancer_Characters and the Silhouette_Dancer (amended).
4. THE Ghost_Dancer SHALL appear as a glowing, translucent, generic figure with no costume, mask, or ritual imagery; Requirement 15.12 and 15.13 define the look of the Dancer_Characters, and the Silhouette_Dancer SHALL be a filled, rounded silhouette without face or symbols (amended).
5. WHEN the Groove_Analyzer detects a drum groove, THE Background_Singers SHALL sing a wordless ooh or aah phrase that answers the groove in the gap after the drum phrase.
6. THE Background_Singers SHALL be synthesised by the Sound_Engine without audio files, sing no lyrics, and be described in the docs and About screen as synthesised, not as traditional song.
7. THE Studio SHALL provide a toggle for the Background_Singers, on by default.
8. THE Sound_Engine SHALL limit the Background_Singers to the Singer_Budget of 2 simultaneous voices, and Background_Singers voices SHALL NOT count against the maximum voice count in `steering/tech.md`.
9. WHILE reduced motion is in effect (Requirement 7.4 and Requirement 17.8), THE Ghost_Dancer SHALL stand still with a soft glow whose brightness follows the energy (amended).
10. WHEN the Recorder is recording, THE Recorder SHALL include the Background_Singers in the master output.
11. THE Studio SHALL keep the Ghost_Dancer, the Background_Singers, and their documentation free of content that the culture-and-ethics steering file forbids.

### Requirement 14: Realistic 3D Stage

**User Story:** As a learner, I want the instruments to look like the real thing in 3D, so that I recognise them and want to play them.

#### Acceptance Criteria

1. THE Stage SHALL render the Active_Set with three.js, replacing the CSS 3D Stage.
2. THE Stage SHALL build each of the six Core_Instruments as a Procedural_Model from lathe, extrude, or primitive geometry, with generated wood and hide textures, and load no instrument model or texture files; the Dancer_Assets are the only model files the Stage loads (amended).
3. THE Stage SHALL light the scene with directional and ambient lighting and soft shadows.
4. WHEN a user touches the Stage, THE Stage SHALL cast a Hit_Ray, and IF the Hit_Ray meets a Target mesh, THEN THE Sound_Engine SHALL play that Target.
5. WHEN a user touches several Target meshes simultaneously, THE Stage SHALL play every touched Target.
6. THE 3D Stage lazy chunk, including the glTF loading and dancer code, SHALL remain within the Budget in `steering/tech.md`, and THE Dancer_Assets SHALL remain within the Dancer_Assets row of that Budget (amended).
7. WHERE the device is classified in the lowest quality tier, or IF WebGL is unavailable, THEN THE Studio SHALL display the Fallback_View with the same Targets and sounds.
8. THE Stage SHALL present each instrument with the recognisable form of its type, and THE docs SHALL state that proportions are TBC pending cultural review.
9. THE Stage SHALL keep Target animation, Key_Label display, and the Dancer_Characters visible together, with every Dancer_Character standing behind the instruments and not overlapping any Target (amended).

### Requirement 15: Realistic dancers

**User Story:** As a player, I want realistic male and female dancers who move to my playing, so that the Stage feels alive, and I want to choose whether they appear.

#### Acceptance Criteria

1. WHERE the 3D Stage is active and the Dancer_Settings mode is not Off, THE Stage SHALL render rigged Dancer_Characters inside the three.js scene, behind the instruments.
2. THE Studio SHALL offer the Dancer_Settings modes Off, Lead_Pair, and Full group, and the `who` choices male, female, and both.
3. THE Studio SHALL use the mode Lead_Pair and the choice both when the Settings_Store holds no Dancer_Settings.
4. WHEN the user changes a Dancer_Setting, THE Studio SHALL save it to the Settings_Store and apply it to the Stage without a page reload, within 300 ms when the Dancer_Assets are already loaded.
5. IF the Settings_Store entry is missing, unreadable, or holds a value outside the allowed values, THEN THE Studio SHALL use the default for each affected field and keep every valid field.
6. WHEN the mode is Lead_Pair, THE Stage SHALL show one Dancer_Character per chosen sex (one for male, one for female, two for both); WHEN the mode is Full group, THE Stage SHALL show 4 Dancer_Characters for both and 3 for male or female.
7. WHILE more than one Dancer_Character is shown, THE Stage SHALL give each Dancer_Character its own phase offset, and SHALL give each additional Dancer_Character a Dance_Clip different from the lead's whenever at least two Dance_Clips match the current energy.
8. WHILE hits are being played, THE Stage SHALL choose each Dancer_Character's Dance_Clip from the Groove_Analyzer energy, a calmer clip for lower energy and a livelier clip for higher energy, and SHALL change clips with a crossfade of 0.6 seconds.
9. WHILE hits are being played, THE Stage SHALL set the Dance_Clip playback speed from the Groove_Analyzer tempo, limited to the range 0.75 to 1.5 times the authored speed.
10. WHILE hits are being played and the Groove_Analyzer energy is below 0.08, or the Groove_Analyzer reports idle before the fade finishes, THE Stage SHALL play the idle Dance_Clip as a sway.
11. WHEN no hit has occurred for 3 seconds, THE Stage SHALL fade each Dancer_Character out within 2 seconds, and WHEN the fade finishes, THE Stage SHALL stop updating the Dancer_Characters.
12. THE Stage SHALL draw each Dancer_Character with the Spirit_Material: a translucent dark body that keeps the base colour texture and shows an emissive fresnel rim glow.
13. THE Stage SHALL draw a Dancer_Garment on every Dancer_Character that covers the body from the shoulders to the ankles: a kanzu shape (a long, plain, ankle-length robe) on each male Dancer_Character and a gomesi shape (a floor-length dress with raised puffed shoulders and a plain sash at the waist) on each female Dancer_Character. THE Dancer_Garment SHALL use a single plain colour with no pattern, emblem, or text; SHALL be built in code from geometry with no garment model file downloaded; SHALL be attached to the bones of the Dancer_Character so that the garment moves with the body; and SHALL use the Spirit_Material glow. THE garment shapes, their colours, and their association with the names kanzu and gomesi SHALL be marked TBC pending cultural review, SHALL be listed as TBC on the About screen, and SHALL carry a `TODO(cultural-review)` marker in code. THE Studio, docs, and About screen SHALL not present the dancing, or the Dancer_Characters, as representing a traditional dance or tradition.
14. WHILE reduced motion is in effect, THE Stage SHALL hold each Dancer_Character still in a standing pose, with a soft glow whose brightness follows the Groove_Analyzer energy, and SHALL run no dancer animation loop.
15. WHERE the device is classified in the lowest quality tier, or WHILE the Fallback_View is displayed, THE Studio SHALL draw the Silhouette_Dancer as a filled, rounded, glowing silhouette that follows the tempo, energy, fade timing, and reduced-motion rules of Requirements 13.2, 13.3, and 13.9.
16. IF the Dancer_Assets fail to load or decode, THEN THE Studio SHALL show the Silhouette_Dancer behind the Stage for the session and keep every instrument playable.
17. THE About screen SHALL credit Quaternius and the Quaternius_Packs, SHALL name the licence using the wording of `public/models/LICENSE-quaternius.txt`, and SHALL link to that file and to the pack pages.
18. WHILE at least one Dancer_Character is visible and reduced motion is not in effect, THE Stage SHALL run a continuous render loop limited by the Frame_Cap, and WHILE no Dancer_Character is visible and no Target animation is pending, THE Stage SHALL run no render loop.

### Requirement 16: Character assets

**User Story:** As the project owner, I want small, licensed, offline-ready character files produced by a repeatable script, so that the dancers fit the performance budget and the licence trail is clear.

#### Acceptance Criteria

1. THE repository SHALL contain `scripts/build-dancers.ts`, built on the dev dependencies `@gltf-transform/core` and `@gltf-transform/functions`, which reads the Quaternius_Packs source files and writes `public/models/dancer-male.glb`, `public/models/dancer-female.glb`, and `public/models/dancers-anims.glb`.
2. THE script SHALL keep only the chosen Dance_Clips, between 4 and 6 in total, comprising one idle clip, one step or sway clip, and 2 to 3 dance clips of different intensity, and SHALL drop every other clip.
3. THE script SHALL drop the normal and roughness maps, and SHALL resize each base colour texture to at most 512 px on its longer side and encode it as webp or jpeg.
4. THE script SHALL compress the geometry and animation data with meshopt or quantization.
5. IF the combined size of the three `.glb` files exceeds 3 MB, THEN THE script SHALL exit with a failure status naming the largest file and the measured total.
6. IF the joint names of a character do not match the joint names targeted by the kept Dance_Clips, THEN THE script SHALL exit with a failure status naming the first mismatching joint.
7. THE script SHALL remove from each character every mesh named in its accessory list (mask, cape, emblem, or other non-body item), so that only the body and plain clothing remain.
8. THE repository SHALL contain `public/models/LICENSE-quaternius.txt`, holding the source licence text and the attribution for both Quaternius_Packs.
9. THE Studio SHALL request the Dancer_Assets only after the 3D Stage is active and the Dancer_Settings mode is not Off, and SHALL request none of them in the Fallback_View, on the lowest quality tier, or while the mode is Off.
10. THE service worker SHALL precache the Dancer_Assets so that the dancers work offline after the first load.
11. THE asset audit test SHALL allow `src/lib/stage` to reference only the three `.glb` file names above under `models/` and the imports GLTFLoader, MeshoptDecoder, and SkeletonUtils from three.js, and SHALL reject every other model, image, or loader reference.
12. THE repository SHALL keep the Quaternius_Packs source files outside version control, and `.gitignore` SHALL exclude their input directory.
13. IF a Dance_Clip role has no matching source clip, THEN THE script SHALL exit with a failure status naming the role.

### Requirement 17: Bigger instruments and a more playful interface

**User Story:** As a phone player, I want the instruments large on screen and an interface that feels fun, so that playing is easy and enjoyable.

#### Acceptance Criteria

1. THE Stage SHALL compute the Camera_Frame from the bounding box of the instruments, so that the whole box lies inside the view and its outermost projected point on the limiting axis (the width, or the height when height is the limiting dimension) lies at least 80% of the way from the canvas centre to the canvas edge, for each Active_Set size of 1, 2, and 3.
2. WHEN the canvas size, the device orientation, or the Active_Set changes, THE Stage SHALL recompute the Camera_Frame.
3. THE Stage SHALL stand the instruments on a low Stage_Platform whose margin around the instruments' bounding box is at most 0.3 scene units, extended backwards only as far as the standing area of the Dancer_Characters while they are shown, with no other floor.
4. THE Studio SHALL give every interface control (Instrument_Card, mode button, Settings_Drawer control, record control) a touch area of at least 44 by 44 CSS px.
5. THE Stage SHALL give every Target a hit area at least 44 px tall, and at least 44 px wide up to the spacing of its neighbouring Targets, so that hit areas never overlap.
6. THE Instrument_Picker SHALL show each instrument as an Instrument_Card of at least 72 by 72 CSS px with an icon or mini silhouette, the instrument name, and its English subtitle, each name marked TBC as in Requirement 2.12.
7. THE Studio SHALL provide one Settings_Drawer, opened by one button, that holds the dancer mode, the dancer choice, the Background_Singers toggle, a motion setting (system default or reduce), the language choice, and a battery-saver toggle, and THE Studio SHALL show no loose settings buttons outside the Settings_Drawer.
8. WHILE reduced motion is in effect, THE Studio SHALL show no Hit_Spark, no Beat_Light pulse, no Instrument_Card or Settings_Drawer animation, and no dancer animation.
9. WHEN a Target is hit, THE Stage SHALL emit Hit_Sparks at that Target, limited to 48 live particles in total, each ending within 600 ms.
10. WHILE the Groove_Analyzer reports a tempo and is not idle, THE Stage SHALL pulse the Beat_Light with the beat, keeping its intensity between a base value and a maximum value; otherwise THE Stage SHALL hold the Beat_Light at the base value.
11. THE Stage SHALL target 60 fps on the Reference_Device, and WHILE battery-saver is on, WHILE the measured average frame time exceeds 24 ms over the last 60 frames, or WHILE the Groove_Analyzer energy is below 0.08, THE Stage SHALL limit rendering to 30 fps.
12. THE Budget in `steering/tech.md` SHALL include a Dancer_Assets size row of at most 3 MB and a Stage frame-time row, and `scripts/check-budget.ts` SHALL fail the build when the Dancer_Assets row is exceeded.

### Requirement 18: Devpost submission sync hook

**User Story:** As the project owner, I want the Devpost submission draft kept in step with the project, so that the entry is always ready without me re-reading the form.

#### Acceptance Criteria

1. THE repository SHALL contain a Kiro hook, `.kiro/hooks/devpost-submission-sync.json`, that fires WHEN a file is saved, created, or deleted under `src/`, `data/`, `docs/` (other than `docs/devpost-submission.md`), or `.kiro/specs/`.
2. WHEN the hook fires, THE hook SHALL fetch the current Kiroween submission form with the Devpost MCP `get_submission_requirements` and update `docs/devpost-submission.md` so that each current form question has a row with an answer or a marker.
3. THE hook SHALL leave every personal or eligibility field (country, age of majority, eligible jurisdiction, submitter type, organisation, employer, personal opinions, bonus-prize choices, and registration history) marked **USER MUST FILL**.
4. THE hook SHALL state only facts that the repository verifies, and SHALL mark any other statement TBC, following the culture-and-ethics steering file.
5. THE hook SHALL change no file other than `docs/devpost-submission.md`.
6. IF the Devpost MCP call fails, THEN THE hook SHALL leave `docs/devpost-submission.md` unchanged and report the failure.
7. IF a change consists only of tests, formatting, or comments, THEN THE hook SHALL leave `docs/devpost-submission.md` unchanged.
8. WHEN the hook writes `docs/devpost-submission.md`, THE hook SHALL not retrigger itself.

## Stretch (out of core scope)

- Ensemble mode: two devices play together in real time.
- Recorded sample layer loaded lazily over the synthesized sounds.
