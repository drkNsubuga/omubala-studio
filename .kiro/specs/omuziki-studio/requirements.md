# Requirements Document

## Introduction

Omuziki Studio is an offline-capable Progressive Web App where users play six traditional Ugandan instruments (drums, xylophone, flute, adungu, akogo, enkwanzi), follow short guided lessons, and record and share their playing. It is entered in the Kiroween 2026 Resurrection category, reviving traditional instruments in a digital form. Per Devpost `get_key_dates`, the submission deadline is 2026-12-04T22:00:00Z (2:00 PM Pacific Time), and the hackathon is currently in the `submissions_open` phase. All cultural data (instrument names, sizes, tunings, lesson patterns, Luganda labels) is marked TBC until confirmed by cultural reviewers. Endongo, endingidi, ennanga, sekitulege, ensaasi/endege, and agwara/amakondeere are future work, listed on the About screen only. Ensemble mode and recorded samples are stretch items and are out of the core scope.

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

## Requirements

### Requirement 1: Instrument stage

**User Story:** As a learner, I want to tap an instrument on screen, so that I can play it like the real thing.

#### Acceptance Criteria

1. WHEN the Studio loads, THE Studio SHALL display the 2D shell within 2 seconds on the Reference_Device and lazy-load the 3D Stage afterwards.
2. WHEN a user taps a Target, THE Stage SHALL animate the Target and THE Sound_Engine SHALL play the matching sound.
3. WHEN a user touches multiple Targets simultaneously, THE Sound_Engine SHALL play the sound of each touched Target.
4. WHEN a user selects another instrument, THE Stage SHALL display it within 300 ms without reloading the page.
5. IF WebGL is unavailable, THEN THE Studio SHALL display the Fallback_View with the same Targets and sounds.
6. WHERE the device is classified in the lowest quality tier, THE Studio SHALL display the Fallback_View.

### Requirement 2: Instruments

**User Story:** As a user, I want distinct, accurate instruments, so that I learn the real tradition.

#### Acceptance Criteria

1. THE Studio SHALL provide at least 3 drums of different pitch, each with a centre zone and an edge zone.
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
3. WHEN a drum hit position is available, THE Sound_Engine SHALL differentiate centre and edge timbre.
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

1. WHEN the Studio has loaded once, THE Studio SHALL operate fully offline through a service worker.
2. THE Studio SHALL be installable as a PWA.
3. IF the production build exceeds the Budget, THEN THE build script SHALL exit with a failure status and report the exceeded limit.

### Requirement 7: Language, accessibility, and atmosphere

**User Story:** As a Luganda-speaking or English-speaking user, I want a clear, accessible interface, so that I can use the Studio comfortably.

#### Acceptance Criteria

1. THE Studio SHALL provide English and Luganda interface labels from a dictionary file, with Luganda strings marked TBC.
2. THE Studio SHALL provide an accessible label for every Target.
3. THE Studio SHALL allow every Target to be played with keyboard input in the Fallback_View.
4. WHERE the user has set `prefers-reduced-motion`, THE Studio SHALL disable non-essential animation.
5. THE Studio SHALL use a dark Kiroween-themed palette with glowing Target feedback.
6. WHEN the Studio loads, THE Studio SHALL detect the `prefers-reduced-motion` setting, and WHEN that setting changes while the Studio is open, THE Studio SHALL apply the change without a page reload.
7. WHILE `prefers-reduced-motion` is set, THE Studio SHALL display the static presentation, in which Target feedback is a colour change with no motion and no glow pulse.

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

## Stretch (out of core scope)

- Ensemble mode: two devices play together in real time.
- Recorded sample layer loaded lazily over the synthesized sounds.
