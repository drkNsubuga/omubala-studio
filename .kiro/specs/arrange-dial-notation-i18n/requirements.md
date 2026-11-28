# Requirements Document

## Introduction

This feature adds four capabilities to Omubala Studio and one documentation item:

1. An on-stage **Arrange_Dial** that gathers every Arrange-mode action into one round control.
2. **Note_Stickers**: screen-space labels on playable targets showing approximate Western note names, drum zone glyphs and shaker glyphs.
3. **Small_Screen_Play**: guaranteed reachable, touch-sized targets on screens 320 to 700 px wide.
4. **Localisation**: live English/Luganda switching of every UI string, with a complete draft Luganda dictionary flagged TBC.
5. A documentation note explaining why the earlier Luganda switch changed almost nothing.

Existing constants from `src/lib/stage/arrange.ts` are reused: `MOVE_STEP` (0.1), `ROTATE_STEP` (15 degrees), `ZOOM_MIN` (0.6), `ZOOM_MAX` (1.6), `YAW_MAX` (60 degrees), `PITCH_MIN` (12 degrees) and `PITCH_MAX` (60 degrees). Performance budgets, device tiers and Reference_Device are defined in `tech.md` and are not restated here. Note names, glyphs and all Luganda strings are TBC until cultural review, in line with the culture-and-ethics steering. The spec `.kiro/specs/omuziki-studio` is not modified.

## Glossary

- **Stage**: The 3D scene (and its 2D Fallback_View counterpart) where instruments and dancers are shown and played.
- **Arrange_Mode**: The Stage mode in which the user repositions, rotates, zooms and orbits items.
- **Arrange_Dial**: The round on-stage control, composed of labelled segments and a rotatable ring, shown only in Arrange_Mode.
- **Dial_Segment**: One tappable region of the Arrange_Dial that triggers exactly one Dial_Action.
- **Dial_Action**: One of: move-left, move-right, move-up, move-down, rotate-left, rotate-right, zoom-in, zoom-out, orbit-left, orbit-right, orbit-up, orbit-down, select-next, select-previous, reset-layout, done.
- **Dial_Ring**: The outer ring of the Arrange_Dial that the user drags to rotate the selected item freely.
- **Selected_Item**: The instrument or dancer currently chosen in Arrange_Mode.
- **Dancer**: A dancer item on the Stage. A Dancer supports move only, not rotate.
- **Target**: A playable element of an instrument (a key, bar, string, tine, hole, pipe, drum zone or shaker).
- **Note_Sticker**: A screen-space label attached to a Target showing a note name or glyph.
- **Note_Name**: A Western note name with octave (for example C4, F#4) derived from a Target's `freqHz`.
- **Zone_Glyph**: A symbol shown on a drum Target for the centre zone or the edge zone.
- **Shaker_Glyph**: A symbol shown on the ensaasi Target.
- **Key_Badge**: A small secondary label on a Note_Sticker showing the assigned keyboard key.
- **Likely_Keyboard**: A condition that is true when the primary pointer is fine (`(pointer: fine)` media query matches) or when at least one keyboard key is assigned to a Target.
- **Label_Layout**: The pure function that takes projected Target screen rectangles and returns, for each Target, a Note_Sticker placement (visible, hidden or merged) and size.
- **Collision_Rule**: The rule that no two visible Note_Stickers have overlapping screen rectangles.
- **Min_Touch_Size**: 44 CSS px on both axes.
- **Small_Screen**: A viewport whose width is from 320 px to 700 px inclusive.
- **Stage_Zoom_Assist**: A Stage zoom or focus function that enlarges Targets on screen until each reaches Min_Touch_Size.
- **Locale**: The active UI language, either `en` (English) or `lg` (Luganda).
- **I18n_Dictionary**: The file `data/i18n.json` holding `en` and `lg` string tables.
- **Language_Button**: The UI control that switches the Locale.
- **Instrument_Picker**: The control listing instruments as cards and chips.
- **Local_Name**: The Luganda (or other non-English) name of an instrument as stored in the I18n_Dictionary.
- **UI_Component_Set**: The components Learn, About, SettingsDrawer, RecordBar, TakePanel, LoopPanel, Stage3D, App, TapToStart, FallbackView and GhostDancer.
- **Reduced_Motion**: The user preference reported by the motion module (`src/lib/motion.ts`) requesting minimal animation.
- **Small_Reference_Viewport**: A viewport of 320 x 568 CSS px.
- **Shell_Budget**: The initial 2D shell JS gzip limit in `tech.md`.
- **Stage_Chunk_Budget**: The 3D Stage lazy chunk gzip limit in `tech.md` (250 KB).

## Requirements

### Requirement 1: Arrange_Dial presence and actions

**User Story:** As a player on a phone, I want one round control that holds all arrange actions, so that I can arrange the stage without hunting for separate buttons.

#### Acceptance Criteria

1. WHILE the Stage is in Arrange_Mode, THE Stage SHALL display the Arrange_Dial.
2. WHILE the Stage is not in Arrange_Mode, THE Stage SHALL hide the Arrange_Dial.
3. THE Arrange_Dial SHALL provide one Dial_Segment for each of the following Dial_Actions: move-left, move-right, move-up, move-down, rotate-left, rotate-right, zoom-in, zoom-out, orbit-left, orbit-right, orbit-up, orbit-down, select-next, select-previous, reset-layout and done.
4. WHEN the user activates a move Dial_Segment, THE Stage SHALL nudge the Selected_Item by `MOVE_STEP` in the segment's direction, with left and right on the x axis and up and down on the z axis, and SHALL leave the Selected_Item's position on the other axis unchanged.
5. WHEN the user activates a rotate Dial_Segment, THE Stage SHALL rotate the Selected_Item by `ROTATE_STEP` degrees in the segment's direction.
6. WHEN the user activates the zoom-in or zoom-out Dial_Segment, THE Stage SHALL change the camera zoom by one step and clamp the result to the range `ZOOM_MIN` to `ZOOM_MAX`.
7. WHEN the user activates an orbit Dial_Segment, THE Stage SHALL change the camera yaw or pitch by one step and clamp yaw to the range -`YAW_MAX` to `YAW_MAX` and pitch to the range `PITCH_MIN` to `PITCH_MAX`.
8. WHEN the user activates the select-next or select-previous Dial_Segment, THE Stage SHALL change the Selected_Item to the next or previous item, wrapping at the ends of the item list.
9. WHEN the user activates the reset-layout Dial_Segment, THE Stage SHALL restore the default layout and default camera view.
10. WHEN the user activates the done Dial_Segment, THE Stage SHALL commit the current layout and leave Arrange_Mode.
11. THE Arrange_Dial SHALL map each Dial_Action to the same layout and camera result as the existing keyboard command for that action.

### Requirement 2: Dial_Ring free rotation

**User Story:** As a player, I want to drag around the dial ring to turn an item to any angle, so that I am not limited to fixed rotation steps.

#### Acceptance Criteria

1. WHEN the user drags along the Dial_Ring, THE Stage SHALL rotate the Selected_Item by the angular change of the pointer around the Arrange_Dial centre.
2. WHEN the user releases the Dial_Ring after a drag, THE Stage SHALL snap the Selected_Item's rotation to the nearest multiple of `ROTATE_STEP` and commit the layout.
3. IF the Selected_Item is a Dancer, THEN THE Arrange_Dial SHALL ignore Dial_Ring drags and leave the Dancer's rotation unchanged.

### Requirement 3: Dancer restrictions

**User Story:** As a player, I want controls that do not apply to a dancer to look and behave as unavailable, so that I am not misled.

#### Acceptance Criteria

1. WHILE the Selected_Item is a Dancer, THE Arrange_Dial SHALL mark the rotate-left, rotate-right and Dial_Ring controls as disabled using `aria-disabled="true"` and a visibly dimmed style.
2. WHILE the Selected_Item is a Dancer, THE Arrange_Dial SHALL keep the move, zoom, orbit, select, reset-layout and done Dial_Segments enabled.
3. IF the user activates a disabled Dial_Segment, THEN THE Stage SHALL leave the layout and camera unchanged.

### Requirement 4: Dial accessibility and input

**User Story:** As a player using touch, mouse or keyboard, I want every dial segment to be easy to hit and understandable, so that arranging works on any device.

#### Acceptance Criteria

1. THE Arrange_Dial SHALL render each Dial_Segment with a hit area of at least Min_Touch_Size.
2. THE Arrange_Dial SHALL give each Dial_Segment a visible label or icon and an `aria-label` in the current Locale.
3. THE Arrange_Dial SHALL make every enabled Dial_Segment reachable and activatable with the keyboard using Tab, Enter and Space.
4. THE Arrange_Dial SHALL accept activation by mouse and by touch on every Dial_Segment.
5. WHILE Reduced_Motion is active, THE Arrange_Dial SHALL show and hide without animated transitions.
6. WHILE Reduced_Motion is inactive, THE Arrange_Dial SHALL show and hide with an animated transition.

### Requirement 5: Dial placement

**User Story:** As a player on a small phone, I want the dial to fit on screen and stay out of the way of the item I am arranging, so that I can see my changes.

#### Acceptance Criteria

1. THE Arrange_Dial SHALL fit entirely within the Stage bounds on the Small_Reference_Viewport.
2. WHEN the Arrange_Dial position is computed, THE Stage SHALL choose a dial position inside the Stage bounds whose rectangle does not intersect the Selected_Item's screen rectangle, if such a position exists among the four Stage corners and the bottom edge centre.
3. IF no dial position avoids the Selected_Item's screen rectangle, THEN THE Stage SHALL place the Arrange_Dial at the position with the smallest overlapping area.
4. WHEN the viewport is resized or the Selected_Item changes, THE Stage SHALL recompute the Arrange_Dial position.

### Requirement 6: Note_Sticker content

**User Story:** As a learner, I want each playable target to show what note or drum zone it is, so that I know what I am playing.

#### Acceptance Criteria

1. WHEN a pitched Target has a `freqHz` value, THE Note_Sticker SHALL show the Note_Name computed as the nearest equal-tempered note with A4 = 440 Hz.
2. THE Note_Sticker for a pitched Target SHALL show Note_Names using sharp spelling (for example F#4) and octave numbers.
3. THE Note_Sticker for a pitched Target SHALL mark the Note_Name as approximate and TBC, using the `≈` prefix in the visible label and a TBC statement in the accessible description.
4. THE Note_Sticker SHALL present the Note_Name as an approximate Western reference and SHALL NOT present the Note_Name as a claim about the traditional tuning.
5. THE Note_Sticker for a drum Target SHALL show a distinct Zone_Glyph for the centre zone and a distinct Zone_Glyph for the edge zone.
6. THE Note_Sticker for the ensaasi Target SHALL show the Shaker_Glyph.
7. IF a pitched Target has a `freqHz` value that is not a finite number greater than 0, THEN THE Note_Sticker SHALL show no Note_Name for that Target.
8. FOR ALL finite `freqHz` values from 16 Hz to 8000 Hz, THE Note_Name function SHALL return a name whose frequency, computed with A4 = 440 Hz, is within 50 cents of the input frequency.

### Requirement 7: Key_Badge

**User Story:** As a user with a keyboard, I want to see the key for each target, and as a phone user I do not want clutter.

#### Acceptance Criteria

1. WHILE Likely_Keyboard is true and a Target has an assigned keyboard key, THE Note_Sticker SHALL show the Key_Badge as a small secondary label.
2. WHILE Likely_Keyboard is false, THE Note_Sticker SHALL hide the Key_Badge.
3. WHERE the Key_Badge is shown, THE Note_Sticker SHALL render the Key_Badge at a font size smaller than the primary label.

### Requirement 8: Note_Sticker projection, upright orientation and size

**User Story:** As a player, I want labels that stay readable however I turn or orbit the stage, so that I can always read them.

#### Acceptance Criteria

1. THE Stage SHALL position each Note_Sticker in screen space at the projection of its Target's position.
2. THE Note_Sticker SHALL remain upright in screen space regardless of the instrument rotation and the camera yaw and pitch.
3. THE Label_Layout SHALL size each Note_Sticker in proportion to the Target's on-screen size, between a minimum and a maximum font size defined as constants.
4. WHEN the viewport is resized, the camera is refitted, or an Arrange_Mode commit occurs, THE Stage SHALL recompute all Note_Sticker positions and sizes together in one operation, and THE Stage SHALL NOT recompute Note_Sticker sizes on their own without one of these triggers.
5. THE Note_Stickers SHALL set `pointer-events: none` so that touches and clicks reach the Target beneath.

### Requirement 9: Label collision and small targets

**User Story:** As a player, I want labels that never pile on top of each other, so that every visible label is readable.

#### Acceptance Criteria

1. THE Label_Layout SHALL return a set of visible Note_Stickers in which no two screen rectangles overlap (Collision_Rule).
2. IF a Target's on-screen size is smaller than the minimum Note_Sticker size constant, THEN THE Label_Layout SHALL hide that Target's Note_Sticker or merge it with an adjacent Note_Sticker, where hiding is allowed even when an adjacent Note_Sticker exists.
3. WHEN the Label_Layout merges Note_Stickers, THE Label_Layout SHALL produce one merged sticker that shows the range of the merged Note_Names (for example "C4–E4").
4. THE Label_Layout SHALL return the same output for the same input (deterministic).
5. FOR ALL sets of input rectangles, THE Label_Layout SHALL return at most as many visible Note_Stickers as input Targets.
6. WHEN every Target is placed at the same screen position, THE Label_Layout SHALL return at most one visible Note_Sticker covering that position.

### Requirement 10: Small_Screen_Play

**User Story:** As Nakato's student on a cheap phone, I want every instrument target to be reachable by finger, so that I can play it on a small screen.

#### Acceptance Criteria

1. WHILE the viewport is a Small_Screen, THE Stage SHALL give each playable Target a hit area of at least Min_Touch_Size, or THE Stage SHALL offer Stage_Zoom_Assist.
2. WHERE Stage_Zoom_Assist is offered, THE Stage_Zoom_Assist SHALL allow the user to enlarge Targets until each Target's on-screen hit area is at least Min_Touch_Size, within the zoom range `ZOOM_MIN` to `ZOOM_MAX` and by panning or focusing on the Selected_Item.
3. IF a Target's on-screen hit area is smaller than Min_Touch_Size at the current zoom, THEN THE Stage SHALL keep that Target reachable by Stage_Zoom_Assist and SHALL NOT overlap its hit area with another Target's hit area.
4. WHILE the viewport is a Small_Screen, THE Stage SHALL keep every playable Target of the active instrument reachable by touch, either directly or through Stage_Zoom_Assist.
5. THE Note_Stickers SHALL not block touches on Targets (see Requirement 8, criterion 5).

### Requirement 11: Live language switching

**User Story:** As a Luganda speaker, I want the whole interface to change language at once when I press the language button, so that I do not need to reload the app.

#### Acceptance Criteria

1. WHEN the user activates the Language_Button, THE System SHALL switch the Locale between `en` and `lg` and re-render every visible UI string in the new Locale without a page reload.
2. WHEN the Locale changes, THE System SHALL set the `lang` attribute of the `html` element to the new Locale code.
3. WHEN the Locale changes, THE System SHALL update every `aria-label`, `title` and accessible description to the new Locale.
4. THE System SHALL read every user-visible string of the UI_Component_Set from the I18n_Dictionary and SHALL contain no hardcoded user-visible English text in those components.
5. WHEN the Locale changes while a Learn lesson, a recording or the Arrange_Mode is active, THE System SHALL keep that state unchanged, including the Learn lesson's current position, progress, timing and grades, in the same way as for a recording and Arrange_Mode.
6. THE System SHALL persist the chosen Locale on the device only, with no network call.

### Requirement 12: I18n_Dictionary completeness and TBC status

**User Story:** As the maintainer, I want every English key to have a draft Luganda value flagged for review, so that no string stays English by accident and no unverified text is presented as verified.

#### Acceptance Criteria

1. THE I18n_Dictionary SHALL contain a non-empty `lg` value for every key present in `en`.
2. THE I18n_Dictionary SHALL contain a top-level `status` field with the value `TBC`.
3. THE I18n_Dictionary file SHALL carry a `TODO(cultural-review)` marker in a comment field or adjacent documentation.
4. FOR ALL keys in `en`, THE I18n_Dictionary test SHALL fail IF the key has no `lg` value.
5. FOR ALL `{placeholder}` tokens in an `en` value, THE `lg` value of the same key SHALL contain the same set of tokens.
6. IF a requested key is missing from the active Locale, THEN THE System SHALL return the `en` value, and if also missing, the key itself.

### Requirement 13: Instrument names by Locale

**User Story:** As a user, I want to see an instrument's local name with its English name beneath when I use Luganda, so that I learn both.

#### Acceptance Criteria

1. WHILE the Locale is not `en`, THE Instrument_Picker SHALL show the Local_Name as the primary text and the English name below it in a smaller size on each card and each chip.
2. WHILE the Locale is `en`, THE Instrument_Picker SHALL show a single English name and the existing subtitle on each card and chip.
3. WHEN the Locale changes, THE Instrument_Picker SHALL update all cards and chips without a page reload.

### Requirement 14: About screen Luganda note

**User Story:** As a visitor, I want to see that the Luganda text is a draft, so that I do not take it as authoritative.

#### Acceptance Criteria

1. THE About screen SHALL display a visible note stating that Luganda text is a draft marked TBC pending review, in the current Locale.
2. THE About screen SHALL list the Note_Names, Zone_Glyphs and Luganda strings among the data marked TBC.

### Requirement 15: Documentation of the earlier Luganda gap

**User Story:** As a reviewer, I want a short explanation of why the earlier Luganda switch had little visible effect, so that the fix is understood.

#### Acceptance Criteria

1. THE documentation SHALL include a note in `docs/` stating that the earlier `lg` table held about eight keys and that many components used hardcoded English strings, which is why switching Locale changed almost nothing.
2. THE note SHALL state that this feature moves the strings of the UI_Component_Set into the I18n_Dictionary.

### Requirement 16: Budgets and dependencies

**User Story:** As the maintainer, I want the feature to stay inside the performance budget with no new libraries, so that the app stays fast on the Reference_Device.

#### Acceptance Criteria

1. THE build SHALL keep the initial 2D shell JS within the Shell_Budget.
2. THE build SHALL keep the 3D Stage lazy chunk within the Stage_Chunk_Budget.
3. THE feature SHALL add no new runtime or development dependencies to `package.json`.
4. WHEN a budget in criteria 1 or 2 is exceeded, THE `scripts/check-budget.ts` script SHALL fail the build with a non-zero exit code and name the offending bundle.

### Requirement 17: Property-based testing

**User Story:** As the maintainer, I want property tests on the pure logic, so that regressions in note naming, layout, dial mapping and i18n are caught.

#### Acceptance Criteria

1. THE test suite SHALL include a property test that the Note_Name function returns a name within 50 cents of the input frequency for finite `freqHz` from 16 Hz to 8000 Hz (Requirement 6, criterion 8).
2. THE test suite SHALL include a property test that the Label_Layout returns no overlapping visible rectangles and no more visible stickers than inputs (Requirement 9).
3. THE test suite SHALL include a property test that every Dial_Action maps to the specified layout or camera change, that results stay within `ZOOM_MIN` to `ZOOM_MAX`, within yaw and pitch limits, and that Dancer rotate actions leave rotation unchanged (Requirements 1 and 3).
4. THE test suite SHALL include a property test that every key in `en` has a non-empty `lg` value with matching placeholders (Requirement 12).
5. THE test suite SHALL run each property test with at least 100 runs.
6. THE test suite SHALL tag each property test with `Feature: arrange-dial-notation-i18n, Property N: <title>`.
7. THE property tests SHALL be placed next to their module as `<module>.pNN.test.ts`.
