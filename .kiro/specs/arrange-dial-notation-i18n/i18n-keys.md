# i18n keys added by task 4.1

All keys below are new in `data/i18n.json` (`en` value shown). Every key (new and existing) also has a non-empty `lg` draft with identical `{placeholder}` tokens. Existing keys were not renamed. Total: 202 en / 202 lg; 97 new.

Notes for component tasks:
- RecordBar, TakePanel and LoopPanel already use existing keys (`transport.*`, `source.*`, `take.*`, `loop.*`, `ui.download`); no new `record.*`, `take.*` or `loop.*` keys were needed.
- `dial.<action>` covers all 16 `DIAL_ACTIONS`; `arrange.*` keys already existed.
- Learn lesson titles/notes and tuning/instrument `reason` strings come from data files, not this dictionary.
- Interpolate placeholders in the component, e.g. `tr('learn.score').replace('{perfect}', ...)`.
- Instrument subtitles in `lg` are intentionally the English subtitles (culture steering).

## about.*

- `about.title`: About Omubala Studio
- `about.intro`: Omubala Studio is a tribute to traditional Ugandan instruments. It credits the musical traditions of Uganda and the people who keep them alive. All sounds are synthesised on your device and are not recordings of any musician.
- `about.singers`: The background singers are synthesised too. They sing wordless sounds only. They are not recordings and they are not traditional songs. You can turn them off in the play controls.
- `about.credits.title`: Credits
- `about.dancers`: The dancers are generic animated figures that follow your rhythm. They are not a traditional dance.
- `about.garments`: The dancers use the garment shapes below, built in code in plain colours. The shapes, colours and garment names are TBC pending cultural review. They are not claimed to be authentic.
- `about.creditLine`: Dancer models and animations by
- `about.and`: and
- `about.licenceText`: Licence text
- `about.review.title`: Under review
- `about.review.intro`: The following has not yet been reviewed by Ugandan musicians or a cultural institution (TBC):
- `about.tuningUnderReview`: tuning under review
- `about.consultant`: Cultural consultant
- `about.future.title`: Future work
- `about.future.intro`: These instruments are planned but are not playable yet:
- `about.privacy.title`: Privacy
- `about.privacy.body`: No personal data is collected. No accounts, no analytics. Your audio stays on your device.
- `about.lgDraft`: The Luganda text in this app is a draft (TBC). It was machine or AI generated and has not been reviewed by a Luganda speaker yet.
- `about.tbc.names`: Instrument names and spellings
- `about.tbc.tunings`: Tunings and scales
- `about.tbc.lessons`: Lesson rhythms and patterns
- `about.tbc.luganda`: Luganda labels and all Luganda text (drafts, not yet reviewed by a Luganda speaker)
- `about.tbc.drums`: Drum sound values (idealised membrane modes, not measured from real drums)
- `about.tbc.singers`: Background singer pitches and phrases (sound-design choices, not traditional songs)
- `about.tbc.garments`: Dancer garments: a kanzu shape on male dancers and a gomesi shape on female dancers, built in code in plain colours (shapes, colours and garment names pending cultural review)
- `about.tbc.noteNames`: Displayed note names (approximate Western equal-tempered names, not traditional tunings)
- `about.tbc.zoneGlyphs`: Drum zone glyphs (symbols for centre, edge and shaker)

## app.*

- `app.nav`: Mode

## dial.*

- `dial.group`: Arrange controls
- `dial.ring`: Rotate selected item: drag around the ring
- `dial.move-left`: Move left
- `dial.move-right`: Move right
- `dial.move-up`: Move up
- `dial.move-down`: Move down
- `dial.rotate-left`: Rotate left
- `dial.rotate-right`: Rotate right
- `dial.zoom-in`: Zoom in
- `dial.zoom-out`: Zoom out
- `dial.orbit-left`: Look left
- `dial.orbit-right`: Look right
- `dial.orbit-up`: Look up
- `dial.orbit-down`: Look down
- `dial.select-next`: Next item
- `dial.select-previous`: Previous item
- `dial.reset-layout`: Reset layout
- `dial.done`: Done

## fallback.*

- `fallback.view`: Instrument keys

## ghost.*

- `ghost.label`: Dancing figure

## learn.*

- `learn.label`: Learn mode
- `learn.speed`: Practice speed
- `learn.speed.verySlow`: Very slow
- `learn.speed.slow`: Slow
- `learn.speed.normal`: Normal
- `learn.choose`: Choose an instrument
- `learn.all`: All
- `learn.inst.drum`: Drums
- `learn.inst.xylophone`: Xylophone
- `learn.inst.flute`: Flute
- `learn.inst.adungu`: Adungu
- `learn.inst.akogo`: Akogo
- `learn.inst.enkwanzi`: Enkwanzi
- `learn.inst.ensaasi`: Ensaasi
- `learn.inst.endingidi`: Endingidi
- `learn.hint`: Start with a Starter lesson. Each lesson lights the next note on the instrument, and only that instrument’s keys play.
- `learn.level.starter`: Starter
- `learn.level.practice`: Practice
- `learn.tbc`: TBC
- `learn.tbcTitle`: To be confirmed by cultural review
- `learn.lessonMeta`: {instrument} - {count} notes - about {seconds} s at this speed
- `learn.unavailable`: Unavailable: {reason}
- `learn.noTargets`: No targets available for "{id}".
- `learn.unknownTarget`: Lesson refers to unknown target "{id}".
- `learn.fileSkipped`: Lesson file {file} skipped: {reason}
- `learn.start`: Start
- `learn.back`: Lessons
- `learn.progress`: Lesson progress
- `learn.getReady`: Get ready… {n}
- `learn.next`: Next: {target}
- `learn.finishing`: Finishing…
- `learn.grade.perfect`: perfect
- `learn.grade.good`: good
- `learn.grade.miss`: miss
- `learn.result`: Result
- `learn.score`: Perfect {perfect} · Good {good} · Miss {miss} (of {total})
- `learn.retry`: Retry

## note.*

- `note.tbc`: Approximate Western note name, not a traditional tuning (TBC)

## picker.*

- `picker.list`: Instruments
- `picker.tbcAbbr`: TBC

## settings.*

- `settings.locale.en`: EN
- `settings.locale.lg`: LG

## stage.*

- `stage.label`: 3D stage

## sticker.*

- `sticker.centre`: centre
- `sticker.edge`: edge
- `sticker.shaker`: shaker

## tap.*

- `tap.start`: Tap to start

## zoomAssist.*

- `zoomAssist.button`: Zoom in to reach small keys
- `zoomAssist.done`: Done zooming

