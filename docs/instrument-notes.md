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

## Dancer motion (TBC)
The dancers now move from two inputs, tempo (BPM) and intensity (0 to 1), both taken from the groove of the notes you play. The idle pose is the base, and a code overlay (`src/lib/stage/dance-motion.ts`) adds the dance on top.
- **Pace.** The hip cycle speeds up with the tempo, from one circle per two beats to one per beat. Between 90 and 150 BPM the motion blends from a measured, circular groove toward a faster figure-eight with a small shoulder twist. The names "Baksimba-like" and "Nankasa-like" are used only as descriptions of this blend.
- **Intensity.** Low intensity gives a small hip roll, a shallow bend and a light arm sway. High intensity gives bigger hip yaw (up to 25 degrees) and tilt (up to 15 degrees), a sharper accent on every beat, a deeper knee bend (15 to 25 degrees) and elbows closing from 90 to 75 degrees.
- **Form.** Chest and head counter-rotate so they stay upright. Feet stay flat and rise at most 5 cm in small step slides. The hips drop by exactly the amount that keeps the feet on the floor. Tempo and intensity are smoothed, so changes never pop.
- **Known limit.** A drop of 10 to 15 percent of leg length cannot be reached with knees bent 15 to 25 degrees and feet planted. The real drop is about 3 to 9 percent. The knee limit was kept.
- **Not claimed.** These are practice movements from a written description. A Ugandan dancer or cultural institution must review them before they are called Baksimba or Nankasa dances. With reduced motion on, the overlay is off and the dancers stand still.

## Dancers walking and pausing (TBC)
Each dancer now cycles between dancing in place, walking a few short steps around its spot (at most 0.35 m away, at most 0.32 m/s, turning no more than 50 degrees from the audience) and a short pause of about 1 to 2 seconds. During a pause the intensity drops to about 12 percent and the dancer eases back up afterwards. Dancers keep at least 0.6 m apart. Timings and distances are practice values and are TBC. This is not a claim about how Baganda dancers move.

## Dancer attire and dance, second pass (TBC)
- **Female outfit (gomesi shape).** A structured bodice, a floor-length skirt with a light hem trim, a wide contrast sash with two tied tails hanging behind, puffed short shoulder sleeves and short sleeves. The cloth has a subtle woven texture drawn in code, tinted by the garment colour.
- **Male outfit (tunic and wrap).** A fitted tunic with sleeves over a wrapped waist cloth (suuka or kikoyi shape) with a darker band at the waist, a dark hem trim and a knotted tail at the back. The wrap has plain stripes.
- **Cloth motion.** Skirt, wrap, trims and tails lean against the hip tilt and yaw, kick forward a little on the beat and flare slightly as the feet slide. The lean is limited to about 7 degrees and the flare only widens the cloth, so it does not pull into the legs. The dancers stand behind the instruments, so cloth stays clear of them.
- **Dance.** Slow tempos give the measured, circular, Baakisimba-like groove. Fast tempos give the livelier, Muwogola-like figure-eight with more shoulder sway. These two words describe the blend only. The shapes, colours, patterns and movements are TBC and have not been reviewed by a Ugandan dancer, designer or cultural institution. The patterns are generic cloth textures, with no symbols or text. Nothing here claims to be authentic.

## Waist costume: raffia skirt and goat pelt (TBC)
Both dancers now wear, over the cloth skirt or wrap, a raffia-style skirt (ekisenso) and, over the rear hips, a goat-pelt piece (eddiba). The woven waist sash (kikoyi) ties at the front, and its ends hang over the raffia.
- **Raffia.** About 85 to 95 separate tapered strands around the waist, alternating red and yellow, darker at the root and brighter at the frayed tip. Each strand is real geometry, not an alpha texture.
- **Pelt.** A brown leather panel over the back hips with about 150 hair tufts in black, white and grey clumps. Hair tips are slightly darker.
- **Motion.** Both pieces swing with the hips through the same cloth follow-through as the skirt. They always sit outside the skirt surface, which a test checks, so they do not cut into the legs.
- **Not claimed.** The colours, strand length, pelt shape and the use of the names ekisenso, eddiba and kikoyi come from the request and are TBC. They have not been checked by a Ugandan costume maker or cultural institution. This is a code-built stand-in, not a PBR-textured, scanned or fur-card model.

## Ensaasi sound, second pass (TBC)
The shaker is still synthesised noise, with no recorded audio. One hit is now a shake made of two strokes: a forward push of 38 seed strikes in the first 90 ms (dense at the start, then thinning), a 12 ms turn, and a lighter return brush of 22 strikes at 45% strength over 80 ms. Strike times and strengths are random for every hit, so no two shakes match. Each strike feeds a bright "seed on dry shell" band and a warm gourd-body band (800 to 1500 Hz, narrow), and a quiet sandy rustle runs underneath and fades about 0.12 s after the return. There is no click, woodblock, rimshot, hi-hat or metal jingle. Numbers are synthesis choices, not measurements of a real ensaasi, and the three gourd pitches remain TBC.

## Hidden legs and swinging waist attire (TBC)
- **Legs.** The skirt and wrap reach the floor, so the leg skin is removed from the dancer meshes when they load: every triangle whose three corners are weighted mainly to a thigh, calf, foot or toe bone is dropped. The legs still drive the dance underneath, so the cloth moves with them, but nothing of the legs, or the feet, can show through the cloth.
- **Swing.** The raffia strands and the goat pelt are no longer one rigid piece. Each has its own damped spring that lags the hips and overshoots a little, and every vertex moves by how free it is (fixed at the waist, free at the tip), with a small ripple per strand. The pelt is heavier, so it is slower and moves less. Hems flare outward only, and the strands never move inward through the skirt.

## Cloth folds, moving cloth and skin grain (TBC)
- **Folds.** The skirt, wrap and trims are no longer smooth cones. Their radius is modulated around the circle by two overlapping waves that spiral with height and grow deeper toward the hem: nine soft pleats on the gomesi-shape skirt (up to about 8% of the radius) and five wider, diagonal drapes on the wrap (about 6%). The trim uses the same folds, so it stays on the hem. The tunic and bodice have faint waist creases (about 1%). Strands and hair sit outside the deepest fold, which a test checks.
- **Moving folds.** The skirt and wrap swing on soft springs (softer and slower than loose strands). The folds travel around the cloth with the hips and flare outward on the beat, and the surface normals are recomputed each frame, so the pleats catch the light as they move. The waist stays fixed.
- **Material.** Cloth is matt (roughness 0.97), and the woven texture also acts as a bump map so the weave catches the light. Skin and hair get a fine grain bump map, so skin is less like flat plastic. The shipped dancer files carry no normal or roughness maps, so the app cannot restore a scanned skin detail, and the dancers keep the violet spirit look on purpose.
- **Cost.** A pleated skirt is about 1,600 triangles, and one dancer about 4,700, so four dancers are under 20,000 triangles. Not measured on a phone yet.
- **Limit.** These are folds drawn from waves, not a cloth simulation, so cloth does not collide with the body or itself.

## Turning, hip shake, visible lower legs, chorus, picker (TBC)
- **Turning.** About 3 in 10 dance phases now end with a full turn: the dancer turns round, dances facing away for 3.5 to 7 s, then turns back. Direction is random. A test checks that turns happen and always end.
- **Hip shake (female dancers).** A loose spring turns each beat accent and hip swing into a quick wobble of the pelvis that settles after about two swings. The same shake drives the raffia, pelt and skirt springs, so the waist attire shakes with the hips. Amounts are TBC.
- **Legs.** Skirt and wrap now stop at about 14% of body height. Leg skin above the lowest 17% of the body is still removed, so the lower legs and feet show under the hem and nothing shows through the cloth.
- **Chorus.** Each background-singer phrase is now five different people, with about one in three a man an octave lower. They start up to 90 ms apart and are slightly out of tune with each other (up to 14 cents). Each has its own vibrato rate and depth, a slow pitch drift, a scoop up into the note, breath noise and a body size (formant scale). It is still synthesised, wordless sound design, not a traditional song or a recording.
- **Picker.** Instruments that are not active are shown in grayscale; hover or focus brings the colour back. The "up to 3 instruments" warning is now a pill toast under the picker that matches the glowing UI and disappears after 3.5 s.

## Endingidi sound, third pass (TBC)
Still synthesised, with no samples. Following the written brief for pitch, friction and body:
- **Pitch.** A new note slides in from the last one with an exponential glide of 25 to 60 ms (longer for bigger leaps) when it comes within 1.5 s. The first note of a phrase, or one after a pause, scoops up from 30 to 60 cents below. A slide and a scoop never happen together. Vibrato (about 5 Hz, about 1% of the pitch) grows in after 0.2 s.
- **Two bowing styles.** A note within 0.35 s of the last is a brisk stroke: a quick 18 ms attack, a strong bite and no swell. A longer note has a softer 70 to 100 ms attack, a slow swell of 14 to 24% in loudness over 2 to 4 s, and a bow direction change every 1.3 to 2.7 s while it is held.
- **Bow friction.** A noise band centred near 2 kHz (from 1.2 to 3.5 kHz) bites on every attack and every bow change, over a faint steady hiss.
- **Gourd body.** Two resonant bands at about 380 Hz and 1 kHz give the hollow, slightly nasal sound, with a thin edge at 2.3 kHz.
- **Not used.** No square wave, no samples, no reverb or pads, no stepped pitch. The raw sawtooth pair is still a synthesiser waveform, so this stays an approximation. Property 87 checks the plan: glide 25 to 60 ms, scoop 30 to 60 cents, brisk notes crisp and long notes scooped, swelled and re-bowed.

## Note stickers (TBC)
The labels on the instruments show the nearest Western equal-tempered note name (A4 = 440 Hz, sharp spelling, marked with ≈). They are an approximate reference for learners, not a claim about the traditional tuning of any instrument. Drum zone glyphs (centre and edge) and the shaker glyph are also TBC pending cultural review.
