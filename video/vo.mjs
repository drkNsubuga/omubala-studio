/**
 * Voice-over generator for the Omubala Studio trailer.
 *
 * Uses ElevenLabs v3 (eleven_v3) with an African-accented voice.
 *
 * Preferred voices (order of preference):
 *   1. AmaraUg  — Ugandan English, female, warm storytelling
 *   2. Solomon  — East African English, male, authoritative
 *   3. Alice    — fallback British, calm
 *
 * Usage:
 *   node vo.mjs               # generate all missing lines
 *   node vo.mjs h01 d02       # (re)generate specific line IDs
 *
 * Requires:
 *   ELEVENLABS_API_KEY set in environment.
 *   @elevenlabs/elevenlabs-js installed (npm i @elevenlabs/elevenlabs-js).
 *
 * Output: vo/<id>.mp3
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const LINES = JSON.parse(readFileSync(join(HERE, 'lines.json'), 'utf8'));
const OUT_DIR = join(HERE, 'vo');
mkdirSync(OUT_DIR, { recursive: true });

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) { console.error('ELEVENLABS_API_KEY not set'); process.exit(1); }

// Resolve best available voice for Ugandan accent
async function resolveVoice() {
  const r = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': KEY },
  });
  if (!r.ok) throw new Error(`voices list failed: ${r.status}`);
  const { voices } = await r.json();

  // Priority: Ugandan > East African > African English > any warm narrator
  const priority = ['AmaraUg', 'Solomon', 'Amara', 'Alice', 'Rachel'];
  for (const name of priority) {
    const v = voices.find(v => v.name === name);
    if (v) { console.log(`Voice: ${v.name} (${v.voice_id})`); return v.voice_id; }
  }
  // Fallback: search labels for 'african' or 'ugandan'
  const af = voices.find(v =>
    JSON.stringify(v.labels ?? {}).toLowerCase().includes('african') ||
    JSON.stringify(v.labels ?? {}).toLowerCase().includes('ugandan')
  );
  if (af) { console.log(`Voice (label match): ${af.name} (${af.voice_id})`); return af.voice_id; }

  // Last resort: first available
  console.log(`Voice (fallback): ${voices[0].name} (${voices[0].voice_id})`);
  return voices[0].voice_id;
}

const VOICE_ID = process.env.VO_VOICE ?? await resolveVoice();

const want = new Set(process.argv.slice(2));

for (const line of LINES) {
  if (want.size && !want.has(line.id)) continue;
  const out = join(OUT_DIR, `${line.id}.mp3`);
  if (!want.size && existsSync(out)) continue; // skip cached

  // Strip stage directions for TTS but keep emotional cues inline
  const text = line.text.replace(/\[([^\]]+)\]\s*/g, (_, tag) => {
    // Convert common stage directions to ElevenLabs v3 audio tags
    if (/whisper/i.test(tag)) return '<whisper>';
    if (/warm|direct/i.test(tag)) return '';
    if (/dramatic/i.test(tag)) return '';
    return '';
  }).replace(/<whisper>(.*?)(?=<|$)/g, '<whisper>$1</whisper>').trim();

  console.log(`Generating ${line.id}: "${text.substring(0, 60)}..."`);

  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_v3',
        voice_settings: {
          stability: 0.35,          // expressive, natural variation
          similarity_boost: 0.75,
          style: 0.4,               // some style injection for warmth
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!r.ok) {
    console.error(`FAIL ${line.id}: ${r.status}`, (await r.text()).slice(0, 200));
    break;
  }

  writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  console.log(`  ok (cost: ${r.headers.get('character-cost') ?? '?'} chars)`);
}

console.log('Done. Files in:', OUT_DIR);
