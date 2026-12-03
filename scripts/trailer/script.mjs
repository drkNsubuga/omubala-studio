/**
 * Trailer scene data — single source of truth.
 * Target pace: ~150 wpm (standard documentary). Each VO is ≤ 25 words.
 * Total target: ≤ 155 s.
 */

export const VOICE_STYLE =
  'Speak at a natural, confident pace — like a documentary narrator, not a slow movie trailer. ' +
  'East African Kenyan accent, warm and clear. Do not add extra pauses between words.';

export const TTS_MODEL  = 'gemini-2.5-flash-preview-tts';
export const TTS_VOICE  = 'Charon'; // deep male

export const SCENES = [
  {
    id: 'cold-open', dur: 7,
    vo: 'For generations, the drums called Uganda together.',
    source: { kind: 'image', file: 'img_drum.png', effect: 'push-in' },
    caption: 'A tradition is fading.',
    sfx: 'drum-hit',
  },
  {
    id: 'problem', dur: 10,
    vo: 'Today a teacher can have fifty students and no instruments. A producer can own a phone full of Western apps — and still have no way to play the sounds of home.',
    source: { kind: 'image', file: 'img_teacher.png', effect: 'push-in' },
    caption: 'No instruments. No teachers. No local sounds.',
  },
  {
    id: 'beatmaker', dur: 7,
    vo: 'Uganda\'s instruments were slipping out of reach.',
    source: { kind: 'footage', file: 'foot_class.mp4', dur: 7 },
    caption: '...',
  },
  {
    id: 'transition', dur: 3,
    vo: '',
    source: { kind: 'card', text: 'UNTIL NOW', sub: '' },
    caption: '',
    drumHit: true,
    sfx: 'drum-hit',
  },
  {
    id: 'reveal', dur: 11,
    vo: 'Omubala Studio. Eight traditional instruments on any phone. Drums, xylophones, flute, harp, thumb piano, panpipes, shakers, and a bowed fiddle. All synthesised. No downloads.',
    source: { kind: 'shot', shot: 'hook', use: [8, 21] },
    caption: 'Eight instruments · 68 KB · Offline',
  },
  {
    id: 'montage', dur: 10,
    vo: 'Plug in a keyboard — both hands play. Pick up to three instruments at once.',
    source: { kind: 'shot', shot: 'two-hand-play', use: [0, 10] },
    caption: 'Two-hand play · three instruments at once',
  },
  {
    id: 'mobile', dur: 10,
    vo: 'Multi-touch on a glowing dark stage. Install once — plays offline, forever.',
    source: { kind: 'shot', shot: 'hook', use: [12, 22], phone: true },
    caption: 'Multi-touch · offline PWA',
  },
  {
    id: 'learn', dur: 11,
    vo: 'Learn Mode glows the next note on the real instrument. Perfect. Good. Miss. One phone per student — a whole class practises.',
    source: { kind: 'shot', shot: 'learn-mode', use: [0, 11] },
    caption: 'Learn Mode · perfect · good · miss',
  },
  {
    id: 'record', dur: 10,
    vo: 'Record a groove, replay it, layer loops, export. Everything stays on your phone.',
    source: { kind: 'shot', shot: 'record-replay', use: [0, 10] },
    caption: 'Record · replay · loop · export',
  },
  {
    id: 'dancers', dur: 9,
    vo: 'When you play, the spirits of the night dance with you.',
    source: { kind: 'shot', shot: 'hook', use: [14, 24] },
    caption: '...',
    sfx: 'drum-hit',
  },
  {
    id: 'kiro', dur: 14,
    vo: 'Built spec-first with Kiro. Ninety correctness properties. Four hundred and sixty-eight tests. Six hooks keeping tests, budget and this Devpost form current via MCP — automatically.',
    source: { kind: 'shot', shot: 'kiro-tour', use: [20, 34] },
    caption: 'Spec · steering · 6 hooks · 468 tests',
  },
  {
    id: 'cta', dur: 8,
    vo: 'The tradition does not fade. It plays again.',
    source: { kind: 'image', file: 'img_student.png', effect: 'push-in' },
    caption: 'Heritage, resurrected.',
    sfx: 'drum-hit',
  },
  {
    id: 'endcard', dur: 5,
    vo: 'Omubala Studio. Play your heritage.',
    source: { kind: 'card', text: 'PLAY YOUR HERITAGE', sub: 'github.com/drkNsubuga/omubala-studio' },
    caption: '',
  },
];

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

export const FOOTAGE_QUERIES = [
  { q: 'african+school+children', file: 'foot_class.mp4', dur: 6 },
  { q: 'drum+hands+african',      file: 'foot_drum.mp4',  dur: 6 },
  { q: 'smartphone+hands+night',  file: 'foot_phone.mp4', dur: 5 },
];

export const TOTAL_DUR = SCENES.reduce((a, s) => a + s.dur, 0);
