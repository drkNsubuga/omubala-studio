/**
 * Trailer scene data — the single source of truth for the cinematic build.
 * Each scene: id, dur (s), voiceover, image/footage/video source, caption.
 * Budget: ~150 s total (hard limit 179 s).
 */

export const VOICE_STYLE =
  'You are a warm, deep-voiced East African film narrator. Speak slowly with Kenyan English cadence, resonant and proud, like a movie trailer. Pause briefly at line breaks.';

export const TTS_MODEL = 'gemini-3.8-flash-tts';
export const TTS_VOICE = 'Charon'; // deep male narrator

export const SCENES = [
  {
    id: 'cold-open', dur: 10,
    vo: 'For generations... the drums called us together.',
    source: { kind: 'image', file: 'img_drum.png', effect: 'push-in' },
    caption: 'A tradition is fading from daily life.',
  },
  {
    id: 'problem', dur: 13,
    vo: 'But today, a music teacher can have fifty students... and no instruments. A young producer, a phone full of Western apps... and no way to play the sounds of home.',
    source: { kind: 'image', file: 'img_teacher.png', effect: 'push-in' },
    caption: 'No instruments. No teachers. No local sounds.',
  },
  {
    id: 'beatmaker', dur: 8,
    vo: 'The instruments of Uganda were slowly slipping out of reach.',
    source: { kind: 'footage', file: 'foot_class.mp4', dur: 8 },
    caption: '...',
  },
  {
    id: 'transition', dur: 4,
    vo: '', // silence, then one drum hit
    source: { kind: 'card', text: 'UNTIL NOW', sub: '' },
    caption: '',
    drumHit: true,
  },
  {
    id: 'reveal', dur: 13,
    vo: 'Omubala Studio. Eight traditional instruments, resurrected on any phone. Drums. Xylophones. Flute. Harp. Thumb piano. Panpipes. Shakers. And a bowed fiddle.',
    source: { kind: 'shot', shot: 'hook', use: [8, 21] },
    caption: 'Eight instruments. 68 KB. Offline.',
  },
  {
    id: 'montage', dur: 15,
    vo: 'Every sound is synthesised live in the browser — no downloads. Plug in a keyboard, and both hands play. Up to three instruments, at once.',
    source: { kind: 'shot', shot: 'two-hand-play', use: [0, 15] },
    caption: 'Two-hand play · three instruments at once',
  },
  {
    id: 'mobile', dur: 14,
    vo: 'On your phone: multi-touch on a glowing dark stage. Install once... and it plays with no internet at all.',
    source: { kind: 'shot', shot: 'hook', use: [3, 14], phone: true },
    caption: 'Multi-touch · offline PWA',
  },
  {
    id: 'learn', dur: 12,
    vo: 'Learn mode glows the next note on the real instrument, and grades every hit. Perfect. Good. Miss. A whole class can practise at once.',
    source: { kind: 'shot', shot: 'learn-mode', use: [0, 12] },
    caption: 'Learn Mode · perfect, good, miss',
  },
  {
    id: 'record', dur: 12,
    vo: 'Record a groove. Watch the instruments play it back. Layer loops. Export your track. Nothing ever leaves your phone.',
    source: { kind: 'shot', shot: 'record-replay', use: [0, 12] },
    caption: 'Record · replay · loop · export',
  },
  {
    id: 'dancers', dur: 10,
    vo: 'And when you play... the spirits of the night dance with you.',
    source: { kind: 'shot', shot: 'hook', use: [14, 24] },
    caption: '...',
  },
  {
    id: 'kiro', dur: 15,
    vo: 'Built spec-first with Kiro. A design with ninety correctness properties. Four hundred and sixty-eight tests. Steering, hooks, and a Devpost form kept live by M C P.',
    source: { kind: 'shot', shot: 'kiro-tour', use: [0, 15] },
    caption: 'Spec · steering · 6 hooks · 468 tests',
  },
  {
    id: 'cta', dur: 9,
    vo: 'When the old ways meet the phone in every pocket... the tradition does not fade. It plays again.',
    source: { kind: 'image', file: 'img_student.png', effect: 'push-in' },
    caption: '...',
  },
  {
    id: 'endcard', dur: 5,
    vo: 'Omubala Studio. Play your heritage.',
    source: { kind: 'card', text: 'PLAY YOUR HERITAGE', sub: 'github.com/drkNsubuga/omubala-studio · All names & tunings TBC' },
    caption: '',
  },
];

/** Stability image prompts (2 × SD3 + 1 × core = 16 of 18.5 credits). */
export const IMAGE_JOBS = [
  {
    file: 'img_drum.png', model: 'sd3',
    prompt: 'Cinematic close-up film still: weathered wooden Ugandan engoma drum by firelight at night, drumsticks resting on the skin, embers floating in dark air, deep shadows, amber and violet rim light, photorealistic, 35mm film grain, shallow depth of field. No text.',
  },
  {
    file: 'img_teacher.png', model: 'sd3',
    prompt: 'Cinematic film still: a Ugandan secondary-school music teacher standing alone in an empty classroom, fifty empty wooden desks, chalkboard with hand-drawn music notation behind her, warm late-afternoon light through louvered windows, she looks hopeful but concerned, photorealistic, shallow depth of field, 35mm film grain, moody dark tones with amber highlights. No text.',
  },
  {
    file: 'img_student.png', model: 'core',
    prompt: 'Cinematic film still: a young African student in a school uniform in a dark classroom, face softly lit by the glow of a smartphone showing a glowing dark music app, violet and amber light, hopeful expression, photorealistic, 35mm film grain, shallow depth of field. No text.',
  },
];

/** Pixabay search terms for B-roll. */
export const FOOTAGE_QUERIES = [
  { q: 'african+school+children', file: 'foot_class.mp4', dur: 6 },
  { q: 'drum+hands+african', file: 'foot_drum.mp4', dur: 6 },
  { q: 'smartphone+hands+night', file: 'foot_phone.mp4', dur: 5 },
];

export const TOTAL_DUR = SCENES.reduce((a, s) => a + s.dur, 0);
