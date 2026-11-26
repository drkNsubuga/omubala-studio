# Instrument research notes (all TBC)

Carried over from the early project notes. None of this is verified. Each item needs review by a Ugandan musician or cultural institution before it is used in the app, About screen or submission text.

<!-- TODO(cultural-review): verify names, regions, peoples and descriptions below. -->

## Core_Instruments (playable)

- **engoma**: drums used across much of Uganda for ceremonies, communication, and royal or community events (TBC).
- **engalabi**: long cylindrical drum, traditionally topped with reptile skin, associated with Buganda and other regions (TBC).
- **amadinda / embaire**: large wooden log xylophones played with interlocking rhythmic patterns, often by multiple players (TBC).
- **akogo** (akalimba / sansa): thumb piano with plucked tines over a wooden resonator (TBC).
- **adungu**: arched harp associated with northern and northwestern Uganda, such as the Alur and Acholi peoples, made in various sizes (TBC).
- **endere**: flute played in central and eastern communities such as Buganda and Busoga (TBC).
- **enkwanzi**: panpipe made of tuned pipes (TBC).

Future instruments are listed in `docs/future-work.md`.

## Drum sound and 3D model sources

<!-- TODO(cultural-review): all drum parameters, 3D proportions and singer sounds below await review. -->

Sources used (paraphrased):

- Wikipedia, ["Ugandan traditional musical instruments"](https://en.wikipedia.org/wiki/Ugandan_traditional_musical_instruments): describes the engoma as a single-headed drum made of wood with cowhide, struck with a curved stick, and says some examples hold a rattling stone inside.
- Wikipedia, ["Engalabi"](https://en.wikipedia.org/wiki/Engalabi): describes the engalabi as a long, cylindrical drum covered with reptile skin.
- Ideal circular membrane vibration modes, used as a physics model only. The standard partial ratios are about 1, 1.59, 2.14, 2.30, 2.65 and 2.92, which come from zeros of Bessel functions.

What is and is not claimed:

- The values in `data/drums.json` (fundamentals, partial amplitudes, decays, rattle) are sound-design choices. They are TBC and are not measurements of any real engoma or engalabi.
- The 3D model proportions in `src/lib/stage/builders` are TBC.
- No recordings and no 3D model files of Ugandan instruments were used.
- The background singers are synthesised wordless vowels, not traditional songs.
- All of the above awaits review by a Ugandan musician or cultural institution.

## Dancers: sources, garments and review

<!-- TODO(cultural-review): garment shapes, colours and garment names on the spirit dancers await review. -->

- **Sources.** The dancer models and animations are by Quaternius (Universal Base Characters and Universal Animation Library). They are released under CC0 1.0, as recorded in `public/models/LICENSE-quaternius.txt`.
- **Clips.** The app keeps five clips, listed in `data/dancers.json`: idle, step, step-lively, dance-groove and dance-celebrate. These are generic emotes and movement loops. They are not traditional dances and must not be presented as such.
- **Garments.** The source characters wear only underwear painted into the texture. The app therefore dresses them with garment shapes built in code (`src/lib/stage/garments.ts`): a kanzu shape on male dancers and a gomesi shape on female dancers. Colours are plain and single-tone: an off-white (`0xe6dfcc`) for the kanzu shape, and teal (`0x2a9d8f`) with a gold sash (`0xe0b050`) for the gomesi shape. There are no patterns, textures, text or emblems.
- **TBC.** The garment shapes, their colours, and the use of the names kanzu and gomesi for spirit dancers are TBC. They need review by a Ugandan musician or cultural institution before they are treated as accurate.
- **Accessories.** No masks, capes or emblems are present. The accessory lists for both dancers in `data/dancers.json` are empty.
- **Visual review.** The dancers have not yet been reviewed visually in a browser.
- **Data status.** `data/dancers.json` is marked `"status": "TBC"`.

## Tempo, bars, click and quantize (UI limits)
The tempo range (60 to 180 BPM), the bar choices (1, 2, 4), the click sound and the 16th-note quantize grid are user-interface limits chosen for the loop tool. They are not claims about any traditional tempo, rhythm or repertoire.

## Ensaasi and the new lessons (all TBC)
- **Ensaasi (shaker).** Three gourd shakers on handles. The sound is short band-passed noise bursts. The three band centres (2200, 3000, 4000 Hz) are synthesis choices, not tunings. Shape, number and sound are TBC.
- **Lessons.** Each instrument now has a short basics lesson and a longer practice pattern: `drum-groove` (steady pulse, answer, phrase), `xylophone-interlock` and `enkwanzi-hocket` (two parts on alternating pulses, from the interlocking-playing idea in `notes.md`), `flute-phrase`, `adungu-ostinato`, `akogo-ostinato` and `ensaasi-pulse`.
- **What this does not claim.** These patterns are practice exercises. They are not transcriptions of any tradition, and nobody has confirmed they match traditional rhythms or repertoire. A Ugandan musician or cultural institution must replace or confirm them before the app calls them traditional. Every file keeps `"status": "TBC"`.

## Endingidi (TBC)
One bowed string over a tube body. Each of the six playable positions on the neck is a finger position, and the note sounds while you hold it (a sawtooth wave through a low-pass filter with light vibrato). Pitches, body size and neck length are placeholders until a player or institution confirms them. It was moved from the future list to a playable instrument.
