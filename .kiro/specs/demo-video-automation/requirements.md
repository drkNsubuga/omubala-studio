# Requirements Document

## Introduction

Demo_Pipeline is a set of TypeScript scripts in `scripts/` that produces the Omubala Studio demo media at the lowest possible cost. It generates a voice-over with a free-tier cloud text-to-speech provider, captures repeatable app shots with Playwright MCP, accepts manually recorded phone shots, brings the app's synthesised Web Audio into the video, and assembles the result with ffmpeg.

Outputs:

- A 16:9 Master_Video shorter than 3:00 for Devpost and YouTube.
- A 9:16 Vertical_Cutdown of 30 to 45 seconds.
- `demo-thumbnail.png` at 1280x720.
- The README GIFs listed in `docs/media/README.md`.

The script is story-first (hook, inspiration, problem, solution, how it works, Kiro, call to action) and follows the ground rules in `docs/demo-script.md` and the culture-and-ethics steering. All instrument names, tunings, lessons and garment shapes remain TBC. The pipeline sends no personal data anywhere. The only network calls are to the configured TTS provider, and they carry script text only.

## Glossary

- **Demo_Pipeline**: The set of TypeScript scripts in `scripts/` that produces the demo media.
- **Story_Script**: The machine-readable demo script (`docs/demo-story.json`) with ordered Scenes, each holding voice-over text, caption text, shot reference and target duration.
- **Scene**: One unit of the Story_Script. A Scene has an id, a Story_Beat, voice-over text, caption text, a Shot reference and a target duration in seconds.
- **Story_Beat**: One of hook, inspiration, problem, solution, how-it-works, kiro, cta.
- **Ground_Rules**: The rules in the "Ground rules" and "Do not say" sections of `docs/demo-script.md` and the rules in `.kiro/steering/culture-and-ethics.md`.
- **Script_Linter**: The module that checks a Story_Script against the Ground_Rules.
- **Script_Hash**: A SHA-256 hash of the voice-over text of one Scene combined with the TTS provider id, voice id and speaking rate.
- **TTS_Provider**: A module implementing the common text-to-speech interface. Implementations are one free-tier cloud provider and the optional Piper_Fallback.
- **Piper_Fallback**: The optional local TTS_Provider that runs the Piper binary on the author's machine.
- **TTS_Cache**: The on-disk store of synthesised voice-over audio keyed by Script_Hash.
- **Shot**: One recorded video clip, either an Automated_Shot or a Manual_Shot.
- **Automated_Shot**: A Shot recorded by Playwright MCP against the running app, defined by a shot definition file.
- **Manual_Shot**: A Shot recorded by hand on a physical phone, such as the offline shot and phone screenshots, and placed in `assets-src/manual/`.
- **Shot_Manifest**: `assets-src/shots.json`, listing every Shot, its type, file path, duration and status (present or missing).
- **Audio_Capture**: The mechanism that produces a WAV file of the app's synthesised Web Audio output for a Shot.
- **Audio_Capture_Decision**: The recorded decision in the design document on which Audio_Capture mechanism is used, with the rejected alternatives and reasons.
- **Assembler**: The module that builds the Master_Video, Vertical_Cutdown, thumbnail and GIFs by calling ffmpeg.
- **Master_Video**: The 16:9 output at 1920x1080, `dist-media/demo-master.mp4`.
- **Vertical_Cutdown**: The 9:16 output at 1080x1920, `dist-media/demo-vertical.mp4`, 30 to 45 seconds long.
- **Caption_Track**: The burned-in captions generated from Scene caption text and timings, and the matching `.srt` file.
- **Loudness_Target**: Integrated loudness of -14 LUFS with a true peak of at most -1 dBTP.
- **Media_Budget**: The file size limits in `docs/media/README.md`: images under 300 KB, GIFs under 5 MB, video under 20 MB.
- **Media_Checker**: The module that verifies outputs against durations, dimensions, Loudness_Target and Media_Budget.
- **Cost_Report**: A printed summary of every external service used in a run and its cost.

## Requirements

### Requirement 1: Story-first script

**User Story:** As the author, I want one structured script that tells the story in a fixed order, so that judges who watch only the start still understand the project.

#### Acceptance Criteria

1. THE Story_Script SHALL contain Scenes in this Story_Beat order: hook, inspiration, problem, solution, how-it-works, kiro, cta.
2. THE Story_Script SHALL contain at least one Scene for each Story_Beat.
3. THE Story_Script SHALL define for each Scene an id, a Story_Beat, voice-over text, caption text, a Shot reference and a target duration in seconds.
4. THE Story_Script SHALL place the hook Scene first, with a target duration of 3 seconds or less for its first visual change.
5. THE Story_Script SHALL set the sum of Scene target durations to at most 175 seconds.
6. WHEN the Story_Script is loaded and a Scene references a Shot id that is absent from the Shot_Manifest, THE Demo_Pipeline SHALL report the Scene id and the missing Shot id and exit with a non-zero code.
7. THE Story_Script SHALL mark a Scene as eligible for the Vertical_Cutdown through a boolean field, with the eligible Scenes totalling 30 to 45 seconds.

### Requirement 2: Ground rules and cultural safety lint

**User Story:** As the author, I want the script checked automatically against the cultural and honesty rules, so that no unverified claim reaches the video.

#### Acceptance Criteria

1. WHEN the Script_Linter runs, THE Script_Linter SHALL check the voice-over text and caption text of every Scene against the Ground_Rules.
2. IF a Scene contains a placeholder of the form `[__]`, THEN THE Script_Linter SHALL report the Scene id and fail.
3. IF a Scene contains a claim of authenticity or traditional accuracy for tunings, rhythms, repertoire, garments or history, THEN THE Script_Linter SHALL report the Scene id and the matched phrase and fail.
4. IF a Scene contains a user count, adoption figure or revenue claim, THEN THE Script_Linter SHALL report the Scene id and fail.
5. IF a Scene names a cultural consultant or institution, THEN THE Script_Linter SHALL report the Scene id and fail, because `data/about.json` has `consultant: null`.
6. IF a Scene describes the dancers as a traditional dance or as depicting a tradition, THEN THE Script_Linter SHALL report the Scene id and fail.
7. IF a Scene names a third-party product other than Kiro, Devpost, Quaternius or the web platform features shown, THEN THE Script_Linter SHALL report the Scene id and fail.
8. THE Script_Linter SHALL verify that the Story_Script contains the TBC disclosure for names, tunings, drum sound values and garment shapes, the lesson content TBC disclosure, the not-a-traditional-dance disclosure and the synthesised-singers disclosure.
9. THE Script_Linter SHALL verify that the Story_Script contains no music bed reference and no copyrighted recording or lyric reference.
10. WHEN the Script_Linter finds no violations, THE Script_Linter SHALL exit with code 0.

### Requirement 3: Pluggable free-tier TTS with cache

**User Story:** As the author, I want a swappable free text-to-speech provider with caching, so that voice-over costs nothing and is not regenerated needlessly.

#### Acceptance Criteria

1. THE Demo_Pipeline SHALL define a TTS_Provider interface that accepts voice-over text, a voice id and a speaking rate and returns audio bytes with a sample rate.
2. THE Demo_Pipeline SHALL select the TTS_Provider by a `DEMO_TTS_PROVIDER` environment variable, so that switching providers requires no code change in the Assembler.
3. THE Demo_Pipeline SHALL read TTS provider credentials from environment variables and SHALL NOT write credentials to any file, log or committed artifact.
4. THE Demo_Pipeline SHALL compute the Script_Hash of each Scene from its voice-over text, TTS_Provider id, voice id and speaking rate.
5. WHEN a Scene has a TTS_Cache entry for its Script_Hash, THE Demo_Pipeline SHALL use the cached audio and make no call to the TTS_Provider.
6. WHEN a Scene has no TTS_Cache entry for its Script_Hash, THE Demo_Pipeline SHALL call the TTS_Provider once, store the audio in the TTS_Cache under that Script_Hash and use the stored audio.
7. WHEN the voice-over text, voice id, speaking rate or provider id of a Scene changes, THE Demo_Pipeline SHALL compute a different Script_Hash.
8. IF the cloud TTS_Provider returns an error or exceeds its free-tier quota, THEN THE Demo_Pipeline SHALL print the Scene id and the provider error before exiting with a non-zero code, unless the Piper_Fallback is enabled.
9. WHERE the Piper_Fallback is enabled by `DEMO_TTS_FALLBACK=piper`, THE Demo_Pipeline SHALL synthesise a Scene with the Piper_Fallback after the cloud TTS_Provider fails for that Scene.
10. WHERE the Piper_Fallback is used, THE Demo_Pipeline SHALL include the Piper provider id in the Script_Hash of that Scene.
11. THE Demo_Pipeline SHALL send only Scene voice-over text to the TTS_Provider and SHALL NOT send any personal data.
12. WHEN a TTS_Cache is created, THE Demo_Pipeline SHALL store it in a git-ignored directory.

### Requirement 4: Voice-over timing

**User Story:** As the author, I want each Scene's voice-over to fit its visuals, so that the video stays under three minutes and captions line up with speech.

#### Acceptance Criteria

1. WHEN voice-over audio is available for a Scene, THE Demo_Pipeline SHALL measure its duration in milliseconds and require the duration to be strictly greater than 0 ms.
2. THE Demo_Pipeline SHALL set the duration of each Scene to the larger of its voice-over duration plus 300 ms and its target duration.
3. IF the sum of Scene durations exceeds 179 seconds, THEN THE Demo_Pipeline SHALL report the total and the three longest Scenes and exit with a non-zero code.
4. WHEN the Demo_Pipeline computes Scene durations, THE Demo_Pipeline SHALL produce a timeline with each Scene start time equal to the sum of the durations of the preceding Scenes.
5. IF the measured voice-over duration of a Scene is 0 ms or could not be measured, THEN THE Demo_Pipeline SHALL report the Scene id and exit with a non-zero code.

### Requirement 5: Automated shot capture with Playwright MCP

**User Story:** As the author, I want repeatable app shots recorded by script, so that I can re-shoot after any UI change without redoing them by hand.

#### Acceptance Criteria

1. THE Demo_Pipeline SHALL define each Automated_Shot in a shot definition file listing a viewport size, a start URL, an ordered list of actions (click, key press, wait) and an output path.
2. WHEN an Automated_Shot is run, THE Demo_Pipeline SHALL record the shot at the viewport size in its definition, at 30 frames per second.
3. THE Demo_Pipeline SHALL record Automated_Shots against a local build served from `dist/` or the Vite preview server, and SHALL NOT require a deployed URL.
4. WHEN an Automated_Shot starts, THE Demo_Pipeline SHALL clear browser storage so that no personal data or previous settings appear.
5. IF an action in an Automated_Shot cannot find its target within 5 seconds, THEN THE Demo_Pipeline SHALL report the shot id and action index and exit with a non-zero code.
6. THE Demo_Pipeline SHALL provide Automated_Shots for the hook, settings drawer, instrument switch, two-hand keyboard play, three-instrument limit, Learn mode, record and replay, reduced motion and About screens.
7. THE Demo_Pipeline SHALL provide Automated_Shots for the Kiro tour showing `.kiro/specs/`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/` and a real `npm run test` result.
8. WHEN an Automated_Shot completes, THE Demo_Pipeline SHALL write the clip path, duration and status present to the Shot_Manifest.
9. THE Demo_Pipeline SHALL derive every on-screen label an action targets from `data/i18n.json` or the labels listed in `docs/demo-script.md`, so that a label change is detected as a missing target.
10. WHEN a test count appears in a Kiro tour shot, THE Demo_Pipeline SHALL display the count produced by the actual test run in that recording.

### Requirement 6: Manual phone shots

**User Story:** As the author, I want a clear way to add phone-only shots, so that the offline and real-device footage sits in the same video as the automated shots.

#### Acceptance Criteria

1. THE Demo_Pipeline SHALL list each Manual_Shot in the Shot_Manifest with a file name, expected duration and instructions for the author.
2. WHEN the Demo_Pipeline runs, THE Demo_Pipeline SHALL set the status of each Manual_Shot to present if its file exists in `assets-src/manual/` and to missing otherwise.
3. IF a Manual_Shot is missing, THEN THE Demo_Pipeline SHALL print its file name and instructions and continue with a placeholder card that reads "Shot pending".
4. WHERE a build is marked as a release by the `--release` flag, THE Demo_Pipeline SHALL exit with a non-zero code if any Shot has status missing or any placeholder card appears.
5. WHEN a Manual_Shot is present, THE Demo_Pipeline SHALL normalise it to the target frame rate and to the Master_Video frame size without altering its aspect ratio, adding padding where required.
6. THE repository SHALL contain a committed `.gitignore` entry for `assets-src/manual/`, added once as part of repository setup, so that raw phone recordings are not committed; THE Demo_Pipeline SHALL NOT add or modify that entry at run time.

### Requirement 7: Web Audio capture decision

**User Story:** As the author, I want the app's synthesised sound in the video without a music bed or copyrighted audio, so that the video shows the real instruments.

#### Acceptance Criteria

1. THE design document SHALL contain an Audio_Capture_Decision that compares at least three mechanisms, including recording the page output through an in-page MediaStream destination, rendering through an OfflineAudioContext and capturing system audio, and SHALL state the chosen mechanism with reasons for cost, determinism, and effect on production code.
2. THE Audio_Capture SHALL produce a WAV file at 48000 Hz for each Automated_Shot that contains instrument sound.
3. THE Audio_Capture SHALL capture only the app's Web Audio output and SHALL NOT capture microphone input, system notifications or other applications.
4. WHERE the Audio_Capture requires a hook into the app, THE Demo_Pipeline SHALL inject the hook at record time through the test driver and SHALL NOT add code to `src/` that ships in the production bundle.
5. WHEN an Automated_Shot is recorded, THE Demo_Pipeline SHALL align the captured WAV with the video so that the offset between a key press and its first audible sample is at most 50 ms.
6. THE Demo_Pipeline SHALL record the key press timestamps for each Automated_Shot and SHALL write them to the Shot_Manifest, so that the offset in criterion 5 can be checked.
7. IF the Audio_Capture produces a WAV file with no sample above -60 dBFS for an Automated_Shot that contains key presses, THEN THE Demo_Pipeline SHALL report the shot id and exit with a non-zero code.
8. WHERE a Manual_Shot has its own recorded phone audio, THE Demo_Pipeline SHALL use that audio for the Manual_Shot.

### Requirement 8: Master video assembly

**User Story:** As the author, I want one command that builds a landscape video from shots and voice-over, so that I can upload it to YouTube for Devpost.

#### Acceptance Criteria

1. WHEN the Assembler builds the Master_Video, THE Assembler SHALL produce an H.264 MP4 at 1920x1080 and 30 frames per second with AAC audio.
2. THE Assembler SHALL set the Master_Video duration to more than 0 seconds and less than 180 seconds.
3. THE Assembler SHALL mix, for each Scene, the voice-over audio and the Audio_Capture audio, with the voice-over audible above the instrument sound.
4. THE Assembler SHALL NOT add any music bed or third-party audio file to the Master_Video.
5. THE Assembler SHALL apply loudness normalisation so that the Master_Video measures -14 LUFS integrated, within a tolerance of 1 LU, and a true peak at or below -1 dBTP.
6. THE Assembler SHALL cut to a different shot, zoom level or on-screen element at least once every 5 seconds, and at the first change within 3 seconds of the start.
7. THE Assembler SHALL set the Master_Video file size at or below 20 MB.
8. IF the Master_Video file size exceeds 20 MB after the first encode, THEN THE Assembler SHALL re-encode with a lower bitrate until the size is at or below 20 MB or report the minimum achievable size and exit with a non-zero code.
9. THE Assembler SHALL call ffmpeg through a child process and SHALL NOT require any paid service or watermarking tool.
10. IF the ffmpeg binary is not found, THEN THE Assembler SHALL print an installation instruction and exit with a non-zero code.

### Requirement 9: Burned-in captions

**User Story:** As a judge watching muted, I want captions on screen, so that I can follow the story without sound.

#### Acceptance Criteria

1. THE Assembler SHALL burn the Caption_Track into the Master_Video and the Vertical_Cutdown.
2. THE Assembler SHALL split the voice-over text of each Scene into caption lines of at most 42 characters, with at most 2 lines displayed at once.
3. THE Assembler SHALL display each caption line for at least 1 second and for the span of its spoken words.
4. THE Assembler SHALL keep captions inside the title-safe area, at least 5 percent of the frame height from the bottom edge in the Master_Video and at least 15 percent of the frame height from the bottom edge in the Vertical_Cutdown.
5. THE Assembler SHALL render captions with a text-to-background contrast ratio of at least 4.5:1.
6. THE Assembler SHALL write a `.srt` file of the Caption_Track beside each video.
7. WHEN a Scene contains TBC disclosure text, THE Assembler SHALL display the disclosure as an on-screen caption for the full duration of that disclosure in the voice-over.

### Requirement 10: Vertical cutdown

**User Story:** As the author, I want a 9:16 short cut, so that I can share the project on vertical social platforms.

#### Acceptance Criteria

1. WHEN the Assembler builds the Vertical_Cutdown, THE Assembler SHALL use only Scenes marked eligible in the Story_Script.
2. THE Assembler SHALL produce an H.264 MP4 at 1080x1920 and 30 frames per second with AAC audio.
3. THE Assembler SHALL set the Vertical_Cutdown duration to at least 30 seconds and at most 45 seconds.
4. THE Assembler SHALL start the Vertical_Cutdown with the hook Scene and end it with the call-to-action Scene.
5. WHERE a Shot has a landscape frame, THE Assembler SHALL crop or reframe the Shot to 9:16 around the region defined in the Shot_Manifest, and SHALL NOT stretch the picture.
6. THE Assembler SHALL apply the Loudness_Target to the Vertical_Cutdown.
7. THE Assembler SHALL set the Vertical_Cutdown file size at or below 20 MB.
8. WHEN the Vertical_Cutdown is built, THE Assembler SHALL include the TBC disclosure for names and tunings as an on-screen caption.

### Requirement 11: Call to action and end card

**User Story:** As a viewer, I want a clear next step at the end, so that I know where to try the app.

#### Acceptance Criteria

1. THE Story_Script SHALL end with a cta Scene that shows the repository URL and the live app URL and states "Play your heritage."
2. THE Assembler SHALL render the end card from `data/about.json` and the project configuration, and SHALL read the URLs from a single configuration value.
3. IF the live app URL or repository URL is empty, THEN THE Demo_Pipeline SHALL report the missing value and exit with a non-zero code.
4. THE Assembler SHALL display the end card for at least 3 seconds in the Master_Video and at least 2 seconds in the Vertical_Cutdown.

### Requirement 12: Thumbnail

**User Story:** As the author, I want a thumbnail still extracted from the video, so that the link preview matches the demo.

#### Acceptance Criteria

1. WHEN the Assembler builds the thumbnail, THE Assembler SHALL write `docs/media/demo-thumbnail.png` at 1280x720.
2. THE Assembler SHALL take the thumbnail frame from the timestamp named in the Story_Script for the hook Scene, and SHALL overlay the text "Omubala Studio" and "Eight Ugandan instruments. Offline."
3. THE Assembler SHALL set the thumbnail file size under 300 KB.
4. IF the thumbnail exceeds 300 KB, THEN THE Assembler SHALL re-encode it with palette reduction until the size is under 300 KB.

### Requirement 13: README GIFs and screenshots

**User Story:** As a repository visitor, I want the README media to show the real app, so that I can understand the project at a glance.

#### Acceptance Criteria

1. THE Assembler SHALL produce each GIF listed in `docs/media/README.md` (`hero.gif`, `gif-two-hands.gif`, `gif-arrange.gif`, `gif-dancers.gif`, `gif-learn.gif`, `gif-record-loop.gif`) from the Shot named for that GIF in the Shot_Manifest.
2. THE Assembler SHALL produce each GIF with a duration inside the range stated for that file in `docs/media/README.md`.
3. THE Assembler SHALL produce `hero.gif` at 720 pixels wide with an infinite loop.
4. THE Assembler SHALL set each GIF file size under 5 MB.
5. IF a GIF exceeds 5 MB, THEN THE Assembler SHALL reduce the frame rate, then the colour count, then the width, in that order, until the size is under 5 MB; IF the GIF still exceeds 5 MB after all three reductions, THEN THE Assembler SHALL keep the smallest GIF achieved, print a warning with the file name and size, and continue without changing the exit code.
6. THE Assembler SHALL produce `screenshot-stage-desktop.png` at 1600x900, `screenshot-picker.png` and `screenshot-about.png` at 1000 pixels wide, and each screenshot under 300 KB, from Automated_Shots.
7. WHERE `screenshot-stage-phone.png` and `banner.png` require a real phone or a designed logo, THE Demo_Pipeline SHALL list them as Manual_Shots in the Shot_Manifest.
8. THE Assembler SHALL write GIFs and screenshots to `docs/media/` using the exact file names in `docs/media/README.md`.

### Requirement 14: Output verification

**User Story:** As the author, I want the outputs checked automatically, so that I do not upload a video that breaks Devpost or the README limits.

#### Acceptance Criteria

1. WHEN the Media_Checker runs, THE Media_Checker SHALL measure duration, dimensions, frame rate, audio sample rate, integrated loudness, true peak and file size of each output using ffprobe and ffmpeg.
2. IF the Master_Video duration is 180 seconds or more, THEN THE Media_Checker SHALL report the duration and exit with a non-zero code.
3. IF the Vertical_Cutdown duration is outside 30 to 45 seconds, THEN THE Media_Checker SHALL report the duration and exit with a non-zero code.
4. IF any output other than a GIF exceeds its Media_Budget limit, THEN THE Media_Checker SHALL report the file name, measured size and limit and exit with a non-zero code; IF a GIF exceeds its Media_Budget limit, THEN THE Media_Checker SHALL report the file name, measured size and limit as a warning and leave the exit code unchanged.
5. IF the integrated loudness of the Master_Video or Vertical_Cutdown is outside -15 to -13 LUFS, THEN THE Media_Checker SHALL report the measured value and exit with a non-zero code.
6. IF an output has dimensions different from those stated in these requirements, THEN THE Media_Checker SHALL report the file name and measured dimensions and exit with a non-zero code.
7. WHEN all checks pass, THE Media_Checker SHALL print a summary table with one row per output and exit with code 0.

### Requirement 15: Single-command workflow and cost

**User Story:** As the author, I want one command and a cost summary, so that the pipeline stays cheap and easy to rerun.

#### Acceptance Criteria

1. THE Demo_Pipeline SHALL expose npm scripts `demo:lint`, `demo:tts`, `demo:shots`, `demo:build` and `demo:check`, and a `demo:all` script that runs them in that order.
2. WHEN a stage fails, THE Demo_Pipeline SHALL stop the `demo:all` run at that stage and print the stage name.
3. WHEN a stage is rerun with unchanged inputs, THE Demo_Pipeline SHALL reuse the outputs of that stage and make no TTS_Provider call.
4. THE Demo_Pipeline SHALL use only ffmpeg, Playwright MCP and a free-tier TTS_Provider as external tools, and SHALL NOT require a paid subscription.
5. WHEN the `demo:all` script ends, including when it stops at a failed stage, THE Demo_Pipeline SHALL print a Cost_Report covering the stages that completed before the end, listing each external service used, the number of TTS characters sent and the cost, which is 0 for free-tier use.
6. THE Demo_Pipeline SHALL write generated media to `dist-media/` and the TTS_Cache to a git-ignored directory, and SHALL copy only the files named in `docs/media/README.md` into `docs/media/`.
7. THE Demo_Pipeline SHALL include no analytics, accounts or telemetry code.

### Requirement 16: Module structure and tests

**User Story:** As a maintainer, I want the pipeline as typed modules with tests, so that it follows the project's conventions and can be changed safely.

#### Acceptance Criteria

1. THE Demo_Pipeline SHALL be written in TypeScript in strict mode in `scripts/`, with one module per concern: script linter, TTS provider, TTS cache, timeline, shot runner, audio capture, caption builder, assembler and media checker.
2. THE Demo_Pipeline SHALL place each test file next to its module as `<module>.test.ts`, and each property test as `<module>.pNN.test.ts`.
3. THE Demo_Pipeline SHALL test the Script_Hash, the timeline computation, the caption line splitting, the Script_Linter rules and the Media_Checker limits with Vitest and fast-check at 100 runs or more per property.
4. THE Demo_Pipeline SHALL keep the pure logic (hashing, timeline, caption splitting, linting, size and duration checks) free of file system, network and child process calls, so that unit tests run without ffmpeg, a browser or a network connection.
5. WHEN `npm run test` is run, THE Demo_Pipeline SHALL pass all its tests without ffmpeg, Playwright or a TTS account installed.
6. THE Demo_Pipeline SHALL NOT add production dependencies to the app bundle, and SHALL declare all pipeline-only packages as devDependencies.
7. THE Demo_Pipeline SHALL NOT change the initial JS or precached asset sizes defined in `.kiro/steering/tech.md`.
8. THE Demo_Pipeline SHALL document each npm script, the required environment variables, the manual shots and the Audio_Capture_Decision in `docs/demo-automation.md`.
