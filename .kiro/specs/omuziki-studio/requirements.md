# Requirements Document

## Introduction

Omubala Studio is an offline-capable Progressive Web App where users play six traditional Ugandan instruments (drums, xylophone, flute, adungu, akogo, enkwanzi), follow short guided lessons, and record and share their playing. It is entered in the Kiroween 2026 Resurrection category, reviving traditional instruments in a digital form. Per Devpost `get_key_dates`, the submission deadline is 2026-12-04T22:00:00Z (2:00 PM Pacific Time), and the hackathon is currently in the `submissions_open` phase. All cultural data (instrument names, sizes, tunings, lesson patterns, Luganda labels) is marked TBC until confirmed by cultural reviewers. Endongo, endingidi, ennanga, sekitulege, ensaasi/endege, and agwara/amakondeere are future work, listed on the About screen only. Ensemble mode (two devices) and recorded samples are stretch items and are out of the core scope.

A later iteration adds physically informed drum synthesis including a distinct engalabi (Requirement 10), two-hand keyboard play (Requirement 11), multi-instrument play on one device (Requirement 12), groove-driven Ghost_Dancer and Background_Singers (Requirement 13), and a three.js Stage with procedurally modelled instruments (Requirement 14). Drum design draws on [Wikipedia: Ugandan traditional musical instruments](https://en.wikipedia.org/wiki/Ugandan_traditional_musical_instruments) (engoma: single-headed, cowhide skin, struck with a curved stick or hands, some containing a rattling stone) and [Wikipedia: Engalabi](https://en.wikipedia.org/wiki/Engalabi) (long cylindrical drum, reptile skin), plus the standard inharmonic mode ratios of an ideal circular membrane. All derived synthesis parameters are TBC.

A third iteration, based on feedback from the running app (instruments rendered small in the middle of a large empty floor, and a stick-figure dancer), adds realistic rigged 3D dancers (Requirement 15), a build-time pipeline and licence record for the character assets (Requirement 16), larger instruments with a more playful interface (Requirement 17), and a hook that keeps the Devpost submission draft in step with the project (Requirement 18). The characters and clips come from the Quaternius "Universal Base Characters" and "Universal Animation Library" packs, which the project owner has chosen on the basis that they are released under CC0; the licence text shipped with the assets is the authority for that claim and is copied into the repository (Requirement 16.8). This iteration amends Requirements 1.1, 6.1, 7.7, 13.2, 13.3, 13.4, 13.9, 14.2, 14.6, and 14.9 (marked "amended" below).

A fourth iteration, based on feedback from a 465 px wide portrait phone, fixes four problems: the record controls were reachable only by scrolling, instruments shrank as more were added, the adungu strings looked like sticks, and instruments could not be moved or turned. It adds a one-screen mobile layout with a compact instrument strip (Requirement 19), instrument sizes that adapt to the screen aspect ratio instead of shrinking (Requirement 20), realistic adungu strings and neck (Requirement 21), and an Arrange mode in which the user moves, rotates, and views the instruments from other angles, with the result saved on the device (Requirement 22). This iteration amends Requirements 1.2, 7.3, 11.4, 12.3, 12.6, 14.4, 14.5, 14.9, 17.1, 17.2, 17.3, and 17.6 (marked "amended" below).

A fifth iteration turns the record bar into a small looper pedal. While the user records, the Studio also stores a Take (the list of key presses and releases), so that playing a Take back re-plays the notes through the Sound_Engine and lights the same Targets on the Stage as if they were pressed (Requirement 23). A transport with Record, Play or Pause, and Stop controls the playback (Requirement 24). A Loop composer records Layers of notes over a repeating bar count at a chosen tempo, with a click track, a count-in, quantize, per-layer mute and delete, and an audio export of the mix (Requirement 25). Everything stays on the device. This iteration amends Requirements 5.2, 5.5, and 19.5 (marked "amended" below).

## Glossary

- **Studio**: The Omubala Studio web application.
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
- **Compact_Layout**: The phone layout used in Play mode while the viewport is narrower than 700 CSS px.
- **Instrument_Chip**: The compact form of an Instrument_Card used in Compact_Layout: an icon and a short name with the TBC mark, in a horizontally scrollable strip.
- **Aspect_Ratio**: The Stage canvas width divided by its height. Portrait means an Aspect_Ratio below 1, landscape means 1 or above.
- **Default_Slots**: The instrument positions that `layoutSlots(count, aspect)` returns for an Active_Set size and an Aspect_Ratio: one column front to back in portrait, one row in landscape.
- **Size_Floor**: The smallest fraction of its alone-width that an instrument's projected width may have when 2 or 3 instruments are active, set per orientation and count in Requirement 20.2.
- **Tuning_Peg**: A small peg on the adungu neck where one string starts.
- **String_Holder**: The bar on the adungu soundboard where each string ends.
- **Arrange_Mode**: The Stage state in which taps move instruments and the camera instead of playing Targets (Requirement 22).
- **Arrange_Area**: The fixed rectangle on the floor inside which an instrument's footprint must stay while the user arranges instruments.
- **Selected_Instrument**: The instrument that the rotate buttons, rotate keys, and move keys act on in Arrange_Mode.
- **Layout_Record**: The persisted arrangement: per picker id a position (x, z) and a rotation about the vertical axis, plus the camera yaw, pitch, and zoom, stored in the Settings_Store.
- **Note_Event**: One record `{ t, targetId, type }` of a Target press (`down`) or release (`up`), where `t` is a whole number of milliseconds from the start of the Take or from the start of the Loop.
- **Take**: The list of Note_Events captured while the Recorder records, plus its duration in milliseconds; kept in memory with the audio Blob that the Recorder captured at the same time.
- **Transport**: The state machine with modes idle, recording, playing, and paused, and a position in milliseconds, that the Record, Play or Pause, and Stop controls drive.
- **Playback_Source**: The thing the Transport plays: the current Take or the Loop.
- **Replay_Sink**: The component that receives each replayed Note_Event, plays or releases the Target through the Sound_Engine at a given AudioContext time, and lights or unlights that Target on the Stage and in the Fallback_View through the same lit mechanism that the keyboard uses; it also tracks which replayed Targets are held.
- **Lookahead_Scheduler**: The component that, every `TICK_MS = 25` ms, schedules every event due in the next `LOOKAHEAD_MS = 100` ms at its AudioContext time.
- **Loop**: The repeating pattern of Layers in 4/4 time, with a tempo in BPM and a length of 1, 2, or 4 bars.
- **Loop_Length**: `bars * 4 * 60000 / bpm` milliseconds.
- **Layer**: One recorded set of Note_Events in loop time, from 0 up to but not including the Loop_Length, with a muted flag; a Layer holds no audio.
- **Count_In**: The one bar of clicks, at the loop tempo, that plays before a Layer starts recording.
- **Click_Track**: Short synthesised clicks on every beat, with an accent on beat 1, played outside the master output so that the Recorder does not capture them.
- **Quantize**: The option, off or 1/16, that moves each new Note_Event of a Layer to the nearest sixteenth note of the Loop.
- **Loop_Set**: The saved form of the Loop settings (tempo, bars, quantize, click on or off) and its Layers, kept in `localStorage` under its own key on the device.

## Requirements

### Requirement 1: Instrument stage

**User Story:** As a learner, I want to tap an instrument on screen, so that I can play it like the real thing.

#### Acceptance Criteria

1. WHEN the Studio loads, THE Studio SHALL display the 2D shell within 2 seconds on the Reference_Device and lazy-load the 3D Stage afterwards, and THE Studio SHALL load the Dancer_Assets only as specified in Requirement 16.9 (amended).
2. WHEN a user taps a Target and Arrange_Mode is off, THE Stage SHALL animate the Target and THE Sound_Engine SHALL play the matching sound (amended: while Arrange_Mode is on, Requirement 22.2 applies).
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
2. WHEN a user stops recording, THE Recorder SHALL offer play, share, and download actions; play SHALL replay the Take through the Sound_Engine as specified in Requirement 23.6, and share and download SHALL export the audio Blob captured with that Take (amended).
3. WHERE the browser supports sharing files through the Web Share API, THE Recorder SHALL open the native share sheet on share.
4. IF the browser does not support file sharing, THEN THE Recorder SHALL download the recording instead.
5. THE Recorder SHALL keep recordings, Takes, and Layers on the device and send no audio and no Note_Event to any server (amended).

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
3. THE Studio SHALL allow every Target to be played with keyboard input in both the Fallback_View and the Stage, using the Hand_Zone mapping in Requirement 11, except while Arrange_Mode is on (amended; Requirement 22.2).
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
4. WHEN a user presses an assigned key while Arrange_Mode is off, THE Studio SHALL play the matching Target exactly as a tap on that Target does (amended; Requirement 22.2 suspends play keys while Arrange_Mode is on).
5. WHILE a sustained Target (flute hole or enkwanzi pipe) is mapped to a held key, THE Sound_Engine SHALL sustain that note until the key is released.
6. WHEN keys in the left Hand_Zone and the right Hand_Zone are pressed together, THE Sound_Engine SHALL play both Targets.
7. WHERE an instrument has more Targets than keys available in its Hand_Zones, THE Studio SHALL leave the surplus Targets without a key and display no Key_Label on them.

### Requirement 12: Multi-instrument play

**User Story:** As a beatmaker, I want several instruments on screen at once, so that I can layer a drum, a xylophone, and a harp on one device.

#### Acceptance Criteria

1. THE Instrument_Picker SHALL allow the user to select between 1 and 3 instruments for the Active_Set.
2. IF the user attempts to select a fourth instrument, THEN THE Instrument_Picker SHALL keep the Active_Set unchanged and display a message stating the limit of 3.
3. WHEN the Active_Set changes, THE Studio SHALL display all instruments in the Active_Set, placed by the Layout_Record where it holds a position for that instrument and by the Default_Slots of Requirement 20 otherwise, without footprint overlap, and complete the change within 300 ms (amended: the earlier fixed side-by-side placement is replaced by Requirement 20).
4. WHEN the Active_Set has more than one instrument, THE Studio SHALL divide the keyboard into one non-overlapping Keyboard_Zone per instrument, each split into left and right Hand_Zones.
5. WHILE the Active_Set contains several instruments, THE Sound_Engine SHALL apply the maximum voice count in `steering/tech.md` across all of them together.
6. WHILE the Active_Set contains several instruments and Arrange_Mode is off, THE Studio SHALL keep every Target of every instrument playable by touch (amended).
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
4. WHEN a user touches the Stage while Arrange_Mode is off, THE Stage SHALL cast a Hit_Ray, and IF the Hit_Ray meets a Target mesh, THEN THE Sound_Engine SHALL play that Target (amended: while Arrange_Mode is on, touches move, turn, or orbit as in Requirement 22 and play nothing).
5. WHEN a user touches several Target meshes simultaneously while Arrange_Mode is off, THE Stage SHALL play every touched Target (amended).
6. THE 3D Stage lazy chunk, including the glTF loading and dancer code, SHALL remain within the Budget in `steering/tech.md`, and THE Dancer_Assets SHALL remain within the Dancer_Assets row of that Budget (amended).
7. WHERE the device is classified in the lowest quality tier, or IF WebGL is unavailable, THEN THE Studio SHALL display the Fallback_View with the same Targets and sounds.
8. THE Stage SHALL present each instrument with the recognisable form of its type, and THE docs SHALL state that proportions are TBC pending cultural review.
9. THE Stage SHALL keep Target animation, Key_Label display, and the Dancer_Characters visible together, with every Dancer_Character standing behind the arranged bounding box of the instruments, as placed by the Layout_Record or the Default_Slots, and not overlapping any Target; WHEN an arranged placement is committed, THE Stage SHALL place the Dancer_Characters again behind the new box (amended).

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

1. THE Stage SHALL compute the Camera_Frame from the bounding box of the instruments as arranged (by the Default_Slots or the Layout_Record), so that, in the default camera view (yaw 0, default pitch, zoom 1), the whole box lies inside the view and its outermost projected point on the limiting axis (the width, or the height when height is the limiting dimension) lies at least 80% of the way from the canvas centre to the canvas edge, for each Active_Set size of 1, 2, and 3 (amended). The user-set camera of Requirement 22.5 is applied on top of this frame and is not bound by this criterion.
2. WHEN the canvas size, the device orientation, the Active_Set, or a committed instrument placement changes, THE Stage SHALL recompute the Camera_Frame (amended). A pointer drag in progress does not recompute it.
3. THE Stage SHALL stand the instruments on a low Stage_Platform whose margin around the instruments' bounding box is at most 0.3 scene units, extended backwards only as far as the standing area of the Dancer_Characters while they are shown, with no other floor; the platform follows the arranged box and the instruments stay inside the Arrange_Area (amended).
4. THE Studio SHALL give every interface control (Instrument_Card, mode button, Settings_Drawer control, record control) a touch area of at least 44 by 44 CSS px.
5. THE Stage SHALL give every Target a hit area at least 44 px tall, and at least 44 px wide up to the spacing of its neighbouring Targets, so that hit areas never overlap.
6. WHERE the viewport is 700 CSS px wide or wider, THE Instrument_Picker SHALL show each instrument as an Instrument_Card of at least 72 by 72 CSS px with an icon or mini silhouette, the instrument name, and its English subtitle, each name marked TBC as in Requirement 2.12; below 700 px the Instrument_Chip of Requirement 19.3 replaces the card (amended).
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

### Requirement 19: Mobile layout

**User Story:** As a phone player, I want the whole Play screen to fit my display, so that I reach the instruments and the record controls without scrolling.

#### Acceptance Criteria

1. WHILE the Studio is in Play mode and the viewport is narrower than 700 CSS px and at least 480 CSS px tall, THE Studio SHALL size the app to the viewport height (100dvh) so that the page does not scroll vertically or horizontally.
2. WHILE the Compact_Layout is active, THE Studio SHALL stack the header row, the Instrument_Picker strip, the Stage, and the record bar in one column, and THE Stage SHALL take all height that remains after the other three.
3. WHILE the Compact_Layout is active, THE Instrument_Picker SHALL show the instruments as Instrument_Chips in one horizontally scrollable row, each chip holding an icon and a short name with the TBC mark, at least 44 by 44 CSS px, keeping `aria-pressed`, the disabled state, and the Active_Set limit of Requirement 12.2; only the strip scrolls, and the page does not.
4. WHILE the Compact_Layout is active, THE Studio SHALL place the Play, Learn, and About buttons and the settings button in one header row that does not wrap at viewport widths from 320 CSS px.
5. WHILE the Compact_Layout is active in Play mode and the Sound_Engine exists, THE Studio SHALL keep the record bar visible at the bottom of the viewport, padded by the bottom safe-area inset, with its four buttons (Record, Play or Pause, Stop, and More) in one row at viewport widths from 320 CSS px; the More button opens the Take panel (share, download, Take choice) and the Loop panel as an overlay above the record bar that adds no page height (amended).
6. WHILE the Compact_Layout is active, THE Instrument_Picker SHALL show its limit message, a disabled instrument's reason, and the drum parameter note in one status line below the strip that takes no height while empty.
7. WHERE the viewport is 700 CSS px wide or wider, THE Studio SHALL keep the Instrument_Card grid of Requirement 17.6.
8. WHEN the viewport width crosses 700 CSS px through a resize or a rotation, THE Studio SHALL switch between the Compact_Layout and the wide layout without a page reload, and THE Stage SHALL recompute the Camera_Frame as in Requirement 17.2.
9. WHILE the Studio is in Learn mode or About mode, THE Studio SHALL allow the page to scroll.

### Requirement 20: Instrument size that does not shrink

**User Story:** As a phone player, I want each instrument to stay large when I add more, so that I can still play them with my fingers.

#### Acceptance Criteria

1. THE Studio SHALL provide a pure function `layoutSlots(count, aspect)` that returns the Default_Slots for 1 to 3 instruments and an Aspect_Ratio, placing the instruments in one column of rows from front to back with a slight offset in x between rows when the Aspect_Ratio is below 1, and in one row when the Aspect_Ratio is 1 or above.
2. THE Stage SHALL give each active instrument a projected width of at least the Size_Floor times its projected width when shown alone, where the Size_Floor is 1 for one instrument; 0.6 for two and 0.5 for three instruments in portrait; and 0.45 for two and 0.27 for three instruments in landscape. The tolerance and the measurement model are documented in the design; the property test uses `fitCameraToBox` projections, the default camera, instrument boxes of footprint width BASE_FOOTPRINT, and Aspect_Ratios from 0.4 to 2.4.
3. THE Stage SHALL keep the Default_Slots of the instruments free of footprint overlap for every Active_Set size and every Aspect_Ratio.
4. WHEN the Aspect_Ratio crosses 1 through a resize or a rotation, THE Stage SHALL recompute the Default_Slots and the Camera_Frame, and SHALL leave each instrument that has a position in the Layout_Record where the Layout_Record puts it.
5. THE Stage SHALL fit the Camera_Frame to the bounding box of the arranged instruments as specified in Requirement 17.1 (amended).

### Requirement 21: Realistic adungu strings

**User Story:** As a player, I want the adungu to look like a harp with real strings, so that I recognise the instrument and can see a string move when I pluck it.

#### Acceptance Criteria

1. THE Stage SHALL draw each adungu string as a thin round line with a radius from 0.004 to 0.006 scene units after the instrument is scaled into its footprint, in a light gut or nylon colour with a slight sheen, using a tube or thin cylinder geometry and not a box.
2. THE Stage SHALL run each adungu string from a Tuning_Peg on the neck to a String_Holder on the soundboard, so that the two ends of the string coincide with that peg and that holder.
3. THE Stage SHALL draw the adungu neck as one smooth curved tube with no visible segment joints.
4. THE Stage SHALL build exactly one string mesh per adungu string Target, each carrying the Target id, in the order of the Tuning_Data (Requirement 2.8).
5. WHEN an adungu string Target is hit and reduced motion is not in effect, THE Stage SHALL make that string vibrate sideways, largest at its middle and zero at both ends, and return it to rest within 400 ms.
6. WHILE reduced motion is in effect, THE Stage SHALL show no string vibration, and the hit feedback SHALL be the colour change of Requirement 7.7.
7. THE Stage SHALL give each adungu string a hit area of the size set in Requirement 17.5, so that the thin strings stay easy to tap.
8. THE adungu string and neck shapes, and the number and spacing of pegs and strings, SHALL carry a `TODO(cultural-review)` marker in code and SHALL be listed as TBC in `docs/instrument-notes.md`.

### Requirement 22: Arrange mode

**User Story:** As a player, I want to move, turn, and view the instruments from different angles, so that I can set the Stage up the way I like and keep it that way.

#### Acceptance Criteria

1. WHERE the 3D Stage is displayed, THE Stage SHALL provide an Arrange toggle of at least 44 by 44 CSS px with an accessible label and `aria-pressed`, off at each page load; THE Fallback_View SHALL show no Arrange toggle.
2. WHILE Arrange_Mode is on, THE Studio SHALL play no Target from a touch, a pointer, or a play key, and WHEN Arrange_Mode turns on, THE Studio SHALL release every Target that is held.
3. WHEN Arrange_Mode turns off, THE Studio SHALL resume play by touch and by keyboard.
4. WHILE Arrange_Mode is on, WHEN a user drags an instrument with one pointer, THE Stage SHALL move that instrument on the floor with the pointer, SHALL keep its footprint inside the Arrange_Area, and SHALL keep it apart from every other instrument by at least the minimum separation, and the dragged instrument SHALL become the Selected_Instrument.
5. WHILE Arrange_Mode is on, WHEN a user drags on empty space with one pointer, THE Stage SHALL orbit the camera within a yaw of -60 to +60 degrees and a pitch of 12 to 60 degrees, and WHEN a user pinches or uses the mouse wheel, THE Stage SHALL zoom within the zoom range 0.6 to 1.6 times the Camera_Frame distance.
6. WHILE Arrange_Mode is on, WHEN a user twists two pointers, THE Stage SHALL rotate the Selected_Instrument about the vertical axis by the twist angle and, WHEN the two pointers lift, SHALL snap the rotation to the nearest multiple of 15 degrees.
7. WHILE Arrange_Mode is on, THE Stage SHALL show two on-screen rotate buttons of at least 44 by 44 CSS px with accessible labels, each turning the Selected_Instrument by 15 degrees in one direction.
8. WHILE Arrange_Mode is on, THE Stage SHALL show a Reset layout button of at least 44 by 44 CSS px with an accessible label, and WHEN it is pressed, THE Stage SHALL restore the Default_Slots, rotation 0 for every instrument, and the default camera, and SHALL clear the Layout_Record.
9. WHILE Arrange_Mode is on and focus is inside the Stage region, WHEN the user presses an arrow key, THE Stage SHALL move the Selected_Instrument by 0.1 scene units in that direction, WHEN the user presses `[` or `]`, THE Stage SHALL rotate it by 15 degrees to the left or right, WHEN the user presses Tab or Shift+Tab, THE Stage SHALL select the next or previous instrument and, after the last or before the first, SHALL leave the region without trapping focus, and WHEN the user presses Escape, THE Studio SHALL turn Arrange_Mode off.
10. WHILE Arrange_Mode is on, THE Stage SHALL mark the Selected_Instrument visually with a ring on the floor and SHALL announce its name in a polite live region.
11. WHEN an instrument move, rotation, or reset is committed (pointer released, button pressed, key pressed), THE Stage SHALL report the new Layout_Record, and THE Studio SHALL save it to the Settings_Store and the Stage SHALL recompute the Camera_Frame; WHEN a camera orbit or zoom ends, THE Studio SHALL save the camera values without recomputing the Camera_Frame.
12. IF a requested move cannot satisfy both the Arrange_Area and the minimum separation, THEN THE Stage SHALL keep the previous placement of the instruments.
13. THE Settings_Store SHALL hold the Layout_Record with, per picker id, a position (x, z) and a rotation about the vertical axis, plus the camera yaw, pitch, and zoom, and no personal data.
14. IF the stored Layout_Record is missing, unreadable, or holds a value outside the allowed range, THEN THE Studio SHALL use the default for each affected field, SHALL keep every valid field, and SHALL clamp a stored position into the Arrange_Area.
15. WHEN the Studio loads, THE Stage SHALL place each active instrument that has an entry in the Layout_Record at that position and rotation, and SHALL place each other active instrument at its Default_Slot.
16. WHILE reduced motion is in effect, THE Stage SHALL apply arranged moves, rotations, orbits, and resets without animated transitions.
17. WHEN the Active_Set changes while Arrange_Mode is on, THE Stage SHALL keep Arrange_Mode on and select the first active instrument; WHEN the Studio leaves Play mode, THE Studio SHALL turn Arrange_Mode off.
18. THE Stage SHALL keep the Dancer_Characters behind the arranged instruments as specified in Requirement 14.9 (amended).

### Requirement 23: Performance recording with visual replay

**User Story:** As a young producer, I want to record my playing and watch the instruments replay it, so that I can check my take and show it to others.

#### Acceptance Criteria

1. WHEN the user starts recording, THE Studio SHALL start a Take and, in addition to the Recorder audio capture, SHALL store one Note_Event for each Target press (`down`) and each Target release (`up`) made by touch, pointer, or play key, with `t` as a whole number of milliseconds from the start of recording.
2. THE Studio SHALL keep the Note_Events of a Take in non-decreasing order of `t`.
3. WHEN recording ends, THE Studio SHALL add an `up` at the end of the Take for each Target still held, so that every `down` has a later or equal `up` for the same Target and no `up` exists without an earlier `down` for that Target.
4. WHEN recording ends, THE Studio SHALL keep the Take and its audio Blob in memory only, SHALL keep at most `MAX_TAKES = 5` Takes, and SHALL drop the oldest Take when a sixth Take ends.
5. WHEN a Take reaches `MAX_TAKE_MS = 300000` ms or `MAX_TAKE_EVENTS = 4000` Note_Events, THE Studio SHALL end the recording and display a message in the status line.
6. WHEN the user plays a Take, THE Replay_Sink SHALL play each `down` and release each `up` through the Sound_Engine, and SHALL light and unlight the same Target on the Stage and in the Fallback_View through the lit mechanism that the keyboard uses, so that a held Target stays lit from its `down` to its `up`.
7. THE Lookahead_Scheduler SHALL schedule each replayed Note_Event at the AudioContext time `anchor + t / 1000` seconds, where `anchor` is the AudioContext time that corresponds to position 0 of that playback.
8. WHEN a Take starts playing from position 0 and at least one Target of the Take belongs to an instrument outside the Active_Set, THE Studio SHALL set the Active_Set to the instruments that the Take uses, in order of first use, up to the limit of 3 in Requirement 12.1, and WHEN playback ends or stops, THE Studio SHALL restore the previous Active_Set.
9. WHEN every instrument of the Take is already in the Active_Set, THE Studio SHALL leave the Active_Set unchanged.
10. IF the Take uses more than 3 instruments, THEN THE Studio SHALL activate the first 3 in order of first use, SHALL play the Targets of the other instruments through the Sound_Engine without display, and SHALL display a note that says so.
11. WHEN the user changes the Active_Set while a Take or Loop is playing or paused, THE Studio SHALL keep the user's choice and SHALL NOT restore the previous Active_Set.
12. WHILE a Take or Loop plays, THE Studio SHALL play every Target that the user presses, and SHALL NOT store replayed Note_Events in a new Take.
13. THE Studio SHALL let the user choose which kept Take is current, in a labelled list that names each Take by its number and duration, and WHEN the user presses Share or Download, THE Studio SHALL export the audio Blob of the current Take through the path of Requirements 5.3 and 5.4.
14. WHEN a Take plays, THE Sound_Engine SHALL record each replayed Target hit in the same hit log as a live hit, at the time the sound starts, so that the Groove_Analyzer, the Background_Singers, and the Dancer_Characters react as they do to live play.
15. THE Studio SHALL keep Takes in memory only: THE Studio SHALL NOT write a Take or its audio Blob to storage and SHALL NOT send either to a server.

### Requirement 24: Transport

**User Story:** As a player, I want Record, Play or Pause, and Stop controls that work the way a tape deck does, so that I can review my playing without losing my place.

#### Acceptance Criteria

1. THE Studio SHALL provide a Transport with the modes idle, recording, playing, and paused and a position in milliseconds, and THE Transport SHALL start idle at position 0.
2. THE Studio SHALL show three Transport buttons, Record, Play or Pause, and Stop, each at least 44 by 44 CSS px, with a visible text label and an accessible name from `data/i18n.json`.
3. WHILE the Transport is playing, THE Studio SHALL label the Play or Pause button "Pause", set its accessible name to the Pause name, and set `aria-pressed` to `true`, and WHILE the Transport is not playing, THE Studio SHALL label it "Play", set its accessible name to the Play name, and set `aria-pressed` to `false`.
4. WHILE the Transport is recording, THE Studio SHALL set `aria-pressed` to `true` on the Record button and SHALL ignore the Play or Pause button.
5. WHEN the user presses Play while the Transport is idle and the Playback_Source has something to play, THE Transport SHALL enter playing at position 0.
6. WHEN the user presses Pause while the Transport is playing, THE Transport SHALL enter paused and keep its position, THE Lookahead_Scheduler SHALL stop scheduling, and THE Replay_Sink SHALL release every replayed Target that is held and unlight every replayed Target.
7. WHEN the user presses Play while the Transport is paused, THE Transport SHALL enter playing and continue from the kept position.
8. WHEN the user presses Stop while the Transport is playing or paused, THE Transport SHALL enter idle at position 0, THE Replay_Sink SHALL release and unlight every replayed Target, and THE Studio SHALL restore the Active_Set as in Requirement 23.8.
9. WHEN the user presses Stop while the Transport is recording, THE Transport SHALL end the recording as specified in Requirement 23.3 for a Take, or as specified in Requirement 25.6 for a Loop Layer, and enter idle at position 0.
10. WHEN the playing position of a Take reaches its duration, THE Studio SHALL act as if the user pressed Stop.
11. WHEN the user presses the Space key while the Studio is in Play mode, Arrange_Mode is off, the Transport is not recording, no modifier key is down, and the key event does not come from a button, link, text field, select, textarea, element with a role of button, tab, switch, or menuitem, or editable element, THE Studio SHALL toggle Play and Pause (idle becomes playing), SHALL prevent the default page action, and SHALL ignore a repeated key event.
12. THE Studio SHALL keep the keyboard map of Requirement 11 free of the Space key, so that the Space shortcut and the play keys never collide.
13. THE Studio SHALL show the Transport position as text, as `m:ss / m:ss` for a Take and as `Bar b, Beat n` for the Loop, updated at least 4 times per second while the Transport runs, and WHERE reduced motion is not in effect, THE Studio MAY also show a progress bar.
14. WHILE reduced motion is in effect, THE Studio SHALL show no animated playhead, progress bar, or count-in animation and SHALL show the position as text only.
15. WHEN the Studio leaves Play mode, THE Studio SHALL act as if the user pressed Stop.

### Requirement 25: Loop composer

**User Story:** As a beatmaker, I want to record layers over a repeating loop, so that I can build a beat from several instruments with one phone.

#### Acceptance Criteria

1. THE Studio SHALL provide a Loop panel with a tempo from 60 to 180 BPM (default 100), a length of 1, 2, or 4 bars of 4/4 (default 1), a Click_Track toggle (default on), a Quantize choice of off or 1/16 (default off), Record layer, per-Layer mute and delete controls, Clear all, and Export, each control at least 44 by 44 CSS px with an accessible name from `data/i18n.json`.
2. THE Studio SHALL compute the Loop_Length as `bars * 4 * 60000 / bpm` milliseconds, and IF a tempo value outside 60 to 180 or not a number is entered, THEN THE Studio SHALL use the nearest allowed whole BPM, or 100 when the value is not a number.
3. WHILE the Loop has at least one Layer, THE Studio SHALL disable the tempo and length controls and display a message that Clear all unlocks them.
4. WHILE the Click_Track is on and the Loop plays, THE Studio SHALL play one click on every beat, accented on beat 1, and THE Studio SHALL route the clicks outside the master output so that the Recorder does not capture them.
5. WHEN the user presses Record layer, THE Studio SHALL start the Loop at a position of one bar before its start, SHALL play the Count_In clicks whether or not the Click_Track is on, and SHALL play no existing Layer during the Count_In.
6. WHEN the Count_In ends, THE Studio SHALL record the Note_Events of the new Layer for exactly one Loop_Length and then SHALL add the Layer, WHEN the user presses Stop during the Count_In or the recording, THE Studio SHALL discard the unfinished Layer, and WHILE a Layer is recording, THE Studio SHALL ignore the Pause button.
7. WHILE a Layer is recording, THE Studio SHALL play every unmuted existing Layer, so that the user can add each new Layer over the earlier ones, and WHEN the Layer is added, THE Loop SHALL keep repeating with the new Layer.
8. THE Studio SHALL store each Layer's Note_Events with `t` in the range from 0 up to but not including the Loop_Length, in non-decreasing order, with every `down` followed by a later or equal `up` for the same Target, and with at most `MAX_LAYER_EVENTS = 500` Note_Events; a Layer holds no audio.
9. WHERE Quantize is 1/16, THE Studio SHALL move each Note_Event of a new Layer to the nearest sixteenth note of the Loop, so that the moved time differs from the recorded time by at most half a sixteenth note, before it keeps the range of criterion 8; Quantize SHALL NOT change existing Layers.
10. THE Studio SHALL subtract the audio output latency that the browser reports (limited to 0 to 150 ms) from the time of each Note_Event of a new Layer, and SHALL drop a Note_Event whose time becomes negative.
11. THE Studio SHALL keep at most `MAX_LAYERS = 8` Layers, and IF the user presses Record layer while 8 Layers exist, THEN THE Studio SHALL start no recording and display a message that the limit is reached.
12. WHEN the user mutes a Layer, THE Studio SHALL stop playing and lighting that Layer's Note_Events from the next scheduler tick and release that Layer's held Targets; WHEN the user deletes a Layer or presses Clear all, THE Studio SHALL do the same and remove the Layer or all Layers; each mute control SHALL carry `aria-pressed` and an accessible name that includes the Layer number.
13. THE Lookahead_Scheduler SHALL, every `TICK_MS = 25` ms, schedule every Loop event and Click_Track click that falls within the next `LOOKAHEAD_MS = 100` ms, at its AudioContext time, so that each Layer repeats every Loop_Length without timer drift, and THE Replay_Sink SHALL play and light the Targets of the Loop as in Requirement 23.6.
14. WHEN a Loop plays, THE Sound_Engine SHALL record each Target hit as in Requirement 23.14, so that the Background_Singers and the Dancer_Characters react to looped playback as they do to live play.
15. WHEN the user presses Export with at least one unmuted Layer, THE Studio SHALL play the Loop from its start for `N` repeats (a choice of 1 to 4, default 2) plus a tail of `EXPORT_TAIL_MS = 1000` ms while the Recorder captures the master output, SHALL then stop, and SHALL offer the audio through the path of Requirements 5.3 and 5.4; WHEN the user presses Stop during the export, THE Studio SHALL discard the captured audio.
16. WHILE an export runs, THE Studio SHALL disable every Loop control except Stop.
17. WHEN the Loop settings or the Layers change, THE Studio SHALL save the Loop_Set to `localStorage` under the key `omuziki.loop.v1`, holding the tempo, bars, Quantize, click setting, and for each Layer its muted flag and Note_Events, at most 8 Layers of at most 500 Note_Events, and no personal data.
18. IF the stored Loop_Set is missing, unreadable, or holds an invalid value, THEN THE Studio SHALL use the default for each affected field, SHALL keep every valid field, SHALL drop an invalid Layer, SHALL NOT throw, and WHERE storage throws, THE Studio SHALL run with the defaults and save nothing.
19. WHEN the Loop is playing or recording, THE Studio SHALL announce in a polite live region when a Count_In starts, when a Layer recording starts, and when a Layer is added.
20. WHILE reduced motion is in effect, THE Studio SHALL show the Loop position and the Count_In as text only, as in Requirement 24.14.
21. THE docs SHALL state that the tempo range and bar choices are user-interface limits and not claims about any traditional tempo or rhythm, and THE Studio SHALL carry no recorded rhythm, tempo, or repertoire claim about any Core_Instrument.

### Requirement 26: More instruments and a clearer picker
**User Story:** As a player, I want ensaasi and endingidi, and a picker that shows what is active, so that I can play more of the tradition and see my choices.

#### Acceptance Criteria
1. THE Studio SHALL offer eight instruments: the six Core_Instruments, ensaasi (a set of three gourd shakers) and endingidi (one bowed string with six finger positions). Both new instruments SHALL carry `"status": "TBC"` tunings and a `// TODO(cultural-review)` comment, and SHALL leave the Future_Instruments list.
2. WHEN a shaker Target is played, THE Sound_Engine SHALL sound one shake made of a heavier push, a short turn and a lighter return of many randomly timed seed strikes with a quiet continuous rustle, with no click, woodblock or metallic jingle.
3. WHEN an endingidi position is held, THE Sound_Engine SHALL sound a bowed string until release, with a 25 to 60 ms exponential slide from a note played within 1.5 s, a 30 to 60 cent upward scoop on a new phrase, brisk articulated strokes for notes less than 0.35 s apart, a swell and bow changes on long notes, rosin noise between 1.2 and 3.5 kHz on attacks and bow changes, and two gourd resonances near 380 Hz and 1 kHz.
4. THE xylophone voice SHALL be a dry mallet strike on a hardwood bar: a noise clack, a low thud, partial ratios near 1, 2.76 and 5.4, and a decay of 0.1 to 0.42 s that shortens as pitch rises, with no sustained or metallic ring.
5. WHILE an instrument is not in the Active_Set, THE Instrument_Picker SHALL show it in grayscale, and WHEN the Active_Set limit is reached THE Studio SHALL show the warning as a pill message under the picker that disappears after 3.5 s and is announced with `role="alert"`.
6. THE Studio SHALL show the 3D skins of the engoma (cowhide), engalabi (reptile-pattern), xylophone (hardwood on banana-stem supports), adungu and endingidi (cowhide) with procedurally drawn textures and no downloaded images.

### Requirement 27: Arrange mode for instruments and dancers
**User Story:** As a player, I want to move instruments and dancers with a mouse or touch, so that the stage looks the way I like.

#### Acceptance Criteria
1. THE Arrange control SHALL live in the Settings drawer under "Layout", SHALL be shown only on the 3D Stage in Play mode, and SHALL show a Done button and a banner on the Stage while on.
2. WHILE Arrange mode is on, THE Stage SHALL show a faint footprint ring under every instrument and dancer, a bright ring on the selected one, a chip naming it, and rotate buttons for instruments only.
3. WHEN the user drags with a mouse, THE Stage SHALL move the item under the pointer, SHALL rotate an instrument on a right-drag, SHALL orbit on a background drag and SHALL zoom on the wheel; touch SHALL do the same with one finger, two fingers and a pinch.
4. THE dancers SHALL be movable inside the stage limits, SHALL stay at least 0.7 m apart, and their positions SHALL be saved in the layout and restored by Reset layout.
5. WHEN dancers are shown, THE camera SHALL frame the dancers as well as the instruments so they stay visible in portrait and landscape.

### Requirement 28: Lessons that are easy to choose and follow
**User Story:** As a learner, I want slow, clear lessons on the real instrument, so that I can keep up.

#### Acceptance Criteria
1. THE Learn view SHALL offer an instrument filter, list lessons shortest first with a Starter or Practice badge, note count and expected duration, and default to "Very slow" (40% of the lesson tempo) with "Slow" and "Normal" as choices.
2. THE Learn view SHALL show the real instrument (3D Stage or Fallback_View), glow the next note, and grade presses on it.
3. WHILE a lesson runs, THE keyboard SHALL play only the lesson's instrument, and WHILE the lesson list is shown the instrument keys SHALL do nothing.
4. EVERY instrument SHALL have a starter lesson and a longer practice lesson with its own tempo, and every lesson SHALL carry `"status": "TBC"` and a note that it is a practice exercise and not a claim about any tradition.

### Requirement 29: Beat-reactive dance
**User Story:** As a viewer, I want the dancers to move with the tempo and the energy of the playing.

#### Acceptance Criteria
1. THE dancers SHALL be driven by a smoothed tempo and intensity, with the hip cycle going from one circle per two beats to one per beat as the tempo rises from 90 to 150 BPM, and SHALL never jump when either input changes.
2. THE hip yaw SHALL stay within 25 degrees and the tilt within 15 degrees, the knees SHALL bend 15 to 25 degrees, the feet SHALL lift at most 5 cm, the elbows SHALL stay between 75 and 90 degrees, and the chest and head SHALL counter-rotate so they stay upright.
3. EACH dancer SHALL alternate between dancing in place, walking within 0.35 m of its spot at up to 0.32 m/s, and a short pause with reduced intensity, and about 3 in 10 dance phases SHALL include a full turn away from the audience for 3.5 to 7 s that always ends.
4. THE female dancers SHALL have a quick damped hip shake after each accent that also drives the waist attire.
5. WHILE reduced motion is in effect, THE dancers SHALL stand still and the overlay SHALL be off.
6. THE docs SHALL state that all amplitudes, timings and the names "Baakisimba" and "Muwogola" are descriptions of a pace blend and are TBC.

### Requirement 30: Layered outfits that move
**User Story:** As a viewer, I want the dancers to wear believable layered clothes that move.

#### Acceptance Criteria
1. THE female dancer SHALL wear a bodice, a pleated floor-length skirt with hem trim, a contrast sash with two tails, puffed shoulders and sleeves; THE male dancer SHALL wear a fitted tunic, a wrapped waist cloth with a band, hem trim and a knot tail.
2. BOTH dancers SHALL wear a raffia-style skirt of separate red and yellow strands and a goat-pelt piece with brown leather and black and white hair clumps over the rear hips, all built as geometry in code and sitting outside the skirt folds.
3. THE skirts SHALL have pleats whose depth grows from the waist to the hem, with surface normals recomputed as the cloth swings, and the cloth SHALL carry a woven or striped texture with a bump map and no emblem, symbol or text.
4. THE strands, hair and cloth SHALL swing on damped springs that lag the hips, with the waist fixed, the pelt slower than the strands, and hems only flaring outward.
5. THE hem SHALL stop near 14% of body height so the lower legs and feet show below it, and THE leg skin above that SHALL be removed so no leg shows through the cloth.

### Requirement 31: Sung chorus
**User Story:** As a listener, I want the background singers to sound like a group of people.

#### Acceptance Criteria
1. EACH background-singer phrase SHALL be sung by five synthesised voices, about one in three a man an octave lower, starting up to 90 ms apart, tuned within 14 cents of each other, each with its own vibrato, drift, upward scoop, breath noise and formant scale.
2. THE singers SHALL stay wordless, SHALL not count against the 16-voice limit, and SHALL be described in the docs as sound design and not a traditional song.

### Requirement 33: Saved file names and a Download button
1. THE Studio SHALL name every saved or shared recording `<base>-YYYYMMDD-HHMMSS.<ext>` from the local date and time, with the extension taken from the audio type.
2. WHEN a take has recorded audio and the Studio is not recording or exporting, THE main record row SHALL show a Download button that saves the file directly, without opening the More panel.

### Requirement 32: Name
1. THE app's display name SHALL be "Omubala Studio" in the page title, the install name ("Omubala"), the About screen and the docs; internal identifiers (the spec folder, property tags and the `omuziki.*` storage keys) MAY keep their earlier names so saved settings are not lost.
## Stretch (out of core scope)

- Ensemble mode: two devices play together in real time.
- Recorded sample layer loaded lazily over the synthesized sounds.


### Requirement 34: Performance that follows the device
1. THE Studio SHALL choose a quality level (low, mid or high) from the device tier, the device pixel ratio, battery saver, the Save-Data flag and measured slowness, and SHALL use it for the pixel ratio, shadows, dancer count, cloth detail, cloth update rate and spark count.
2. THE canvas pixel ratio SHALL be at least 0.75, at most the device ratio and the level's ceiling, and SHALL keep the drawn pixel count within the level's budget, recalculated on every resize.
3. WHEN the average frame time exceeds 24 ms, THE Stage SHALL step the level down once and keep it there.
4. THE page SHALL not zoom on double tap, pull to refresh, flash on tap, or draw under notches.

### Requirement 35: Small screens, slow phones and defaults
1. WHILE the Compact_Layout is in effect, THE record bar SHALL show icon buttons with their words kept as tooltips and accessible names, and inactive instrument chips SHALL show only their icon.
2. WHEN the lowest 3D quality level still averages more than 1.6 times the frame budget over 90 running frames, at least 3 s after the last quality change, THE Studio SHALL switch to the Fallback_View for the session and say so.
3. THE Background_Singers SHALL be off by default on every device, and ON a phone (touch as the main input and a short side under 700 CSS px) THE dancers SHALL be off by default; a saved setting SHALL always win over these defaults.
4. THE quality level SHALL also set the frame cap, cloth lighting updates, the polyphony limit and the chorus size.
