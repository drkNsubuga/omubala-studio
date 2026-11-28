// Script_Linter: checks a Story_Script against the Ground_Rules
// (docs/demo-script.md and .kiro/steering/culture-and-ethics.md).
// Pure string/array logic. No fs, network or process access.

import type { Scene, StoryScript } from './story-schema';

export interface Match {
  /** The matched phrase, as it appears in the text. */
  phrase: string;
  /** Start index of the match in the text. */
  index: number;
}

export interface Violation {
  sceneId: string;
  rule: string;
  detail?: string;
}

export interface PhraseRule {
  id: string;
  test: (text: string) => Match | null;
}

/** Scene id used for whole-script violations (missing disclosures). */
export const SCRIPT_SCOPE = '(script)';

function firstMatch(text: string, re: RegExp): Match | null {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const m = new RegExp(re.source, flags).exec(text);
  return m ? { phrase: m[0], index: m.index } : null;
}

const NEGATION_BEFORE = /\b(?:not|isn['’]t|is not|never|no)\s+(?:a\s+|an\s+|the\s+)?$/i;

/** First match of `re` that is not directly preceded by a negation. */
function firstUnnegatedMatch(text: string, re: RegExp): Match | null {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  let m: RegExpExecArray | null;
  while ((m = g.exec(text)) !== null) {
    const before = text.slice(Math.max(0, m.index - 16), m.index);
    if (!NEGATION_BEFORE.test(before)) return { phrase: m[0], index: m.index };
    if (m[0].length === 0) g.lastIndex++;
  }
  return null;
}

function stripUrls(text: string): string {
  return text.replace(/https?:\/\/\S+|\b[\w-]+(?:\.[\w-]+)+\/\S*/gi, ' ');
}

// ---- Phrase rules (Requirements 2.2 to 2.7, 2.9) ----

/** 2.2: placeholder of the form `[__]`. */
export const placeholderRule = (text: string): Match | null => firstMatch(text, /\[__\]/);

/** 2.3: claims of authenticity or traditional accuracy. */
export const authenticityRule = (text: string): Match | null =>
  firstMatch(
    text,
    /\b(?:authentic(?:ally|ity)?|genuine(?:ly)?|culturally accurate|(?:traditional(?:ly)?|historical(?:ly)?)[\s-]+accura(?:te|tely|cy)|accurate(?:ly)?\s+(?:tunings?|rhythms?|repertoire|garments?|history)|true to (?:the )?tradition|faithful(?:ly)? (?:to|recreat\w*|reproduc\w*))\b/i,
  );

/** 2.4: user counts, adoption figures and revenue claims. */
export const countsRule = (text: string): Match | null =>
  firstMatch(
    text,
    /\b\d[\d,.]*\s*(?:k|m|million|thousand|\+)?\s*(?:active\s+)?(?:users?|downloads?|installs?|students?|teachers?|learners?|schools?|players?|customers?|subscribers?)\b|\b(?:thousands|millions|hundreds) of (?:users|students|teachers|learners|schools|players)\b|\badoption\b|\brevenues?\b|\bincome\b|\bearnings?\b|\bprofits?\b|[$£€]\s?\d/i,
  );

/** 2.5: naming a cultural consultant or institution. */
export const consultantRule = (text: string): Match | null =>
  firstMatch(
    text,
    /\b(?:consultants?|consulted|institutions?|endorsed by|in partnership with|partnered with|approved by|verified by|validated by|certified by)\b/i,
  );

/** 2.6: describing the dancers as a traditional dance or as depicting a tradition. */
export const traditionalDanceRule = (text: string): Match | null =>
  firstUnnegatedMatch(
    text,
    /\b(?:(?:a|an|the|this)\s+)?(?:traditional|cultural|heritage|authentic|ancestral|folk)\s+(?:dance|dances|dancing|dancers?)\b|\bdancers?\s+(?:that\s+|who\s+)?(?:depict(?:s|ing)?|represent(?:s|ing)?|perform(?:s|ing)?)\s+(?:a\s+|the\s+|our\s+|their\s+)?(?:tradition|culture|heritage)\b|\b(?:baakisimba|bakisimba|muwogola|kiganda dance)\b/i,
  );

const DISALLOWED_BRANDS = [
  'Spotify', 'YouTube', 'TikTok', 'Instagram', 'Facebook', 'WhatsApp', 'Twitter',
  'GarageBand', 'Ableton', 'FL Studio', 'Logic Pro', 'Soundtrap', 'BandLab',
  'ChatGPT', 'OpenAI', 'Claude', 'Copilot', 'Cursor', 'Gemini',
  'Netlify', 'Vercel', 'GitHub', 'Svelte', 'Vite', 'Three\\.js', 'Playwright', 'ffmpeg',
  'ElevenLabs', 'Piper', 'Google', 'Amazon', 'Microsoft', 'Apple', 'Samsung',
  'Android', 'iPhone', 'iOS', 'Mixamo', 'Blender', 'Unity', 'Unreal',
];
const BRAND_RE = new RegExp(`\\b(?:${DISALLOWED_BRANDS.join('|')})\\b`, 'i');

/** 2.7: third-party products other than Kiro, Devpost, Quaternius and web platform features. */
export const brandRule = (text: string): Match | null => firstMatch(stripUrls(text), BRAND_RE);

/** 2.9: music bed and copyrighted recording or lyric references. */
export const musicRule = (text: string): Match | null =>
  firstMatch(
    text,
    /\b(?:music bed|background music|backing (?:track|music)|soundtrack|royalty[- ]free|copyrighted|copyright|lyrics?|(?:cover|remix) of|song by|stock music|sampled? from)\b/i,
  );

export const PHRASE_RULES: readonly PhraseRule[] = [
  { id: 'placeholder', test: placeholderRule },
  { id: 'authenticity-claim', test: authenticityRule },
  { id: 'counts-or-revenue', test: countsRule },
  { id: 'consultant-or-institution', test: consultantRule },
  { id: 'traditional-dance', test: traditionalDanceRule },
  { id: 'third-party-product', test: brandRule },
  { id: 'music-or-copyright', test: musicRule },
];

// ---- Disclosures (Requirement 2.8) ----

export interface DisclosureRequirement {
  id: string;
  /** Exact phrase that must appear, case-insensitive, whitespace-normalised, in some Scene's voice-over or caption. */
  phrase: string;
}

export const REQUIRED_DISCLOSURES: readonly DisclosureRequirement[] = [
  {
    id: 'names-tunings-drum-garments-tbc',
    phrase: 'names, tunings, drum sound values and garment shapes are all TBC',
  },
  { id: 'lesson-content-tbc', phrase: 'lesson content is TBC' },
  { id: 'not-a-traditional-dance', phrase: 'not a traditional dance' },
  { id: 'singers-synthesised', phrase: 'singers are synthesised' },
];

function normalise(text: string): string {
  return text.replace(/\s+/g, ' ').toLowerCase();
}

// ---- Composition ----

/** Runs every phrase rule over the Scene's voice-over and caption; one violation per rule per Scene. */
export function lintScene(scene: Scene): Violation[] {
  const out: Violation[] = [];
  for (const rule of PHRASE_RULES) {
    const m = rule.test(scene.voiceover) ?? rule.test(scene.caption);
    if (m) out.push({ sceneId: scene.id, rule: rule.id, detail: m.phrase });
  }
  return out;
}

/** Reports each required disclosure phrase that appears in no Scene. */
export function lintDisclosures(scenes: readonly Scene[]): Violation[] {
  const haystack = normalise(scenes.map((s) => `${s.voiceover}\n${s.caption}`).join('\n'));
  const out: Violation[] = [];
  for (const d of REQUIRED_DISCLOSURES) {
    if (!haystack.includes(normalise(d.phrase))) {
      out.push({ sceneId: SCRIPT_SCOPE, rule: `missing-disclosure:${d.id}`, detail: d.phrase });
    }
  }
  return out;
}

export function lintStoryScript(script: StoryScript): Violation[] {
  return [...script.scenes.flatMap(lintScene), ...lintDisclosures(script.scenes)];
}
