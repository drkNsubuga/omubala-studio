/**
 * Voice-over generator — Omubala Studio trailer v2
 *
 * ElevenLabs eleven_v3 with Ugandan-accent voice.
 * Voice priority: AmaraUg → Amara → Alice → first available
 *
 * Usage:
 *   node vo.mjs            # generate all (skips cached)
 *   node vo.mjs --force    # regenerate everything
 *   node vo.mjs h01 d02    # regenerate specific IDs
 *
 * Env: ELEVENLABS_API_KEY, VO_VOICE (optional override)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath }  from 'node:url';

const HERE    = dirname(fileURLToPath(import.meta.url));
const LINES   = JSON.parse(readFileSync(join(HERE, 'lines.json'), 'utf8'));
const OUT_DIR = join(HERE, 'vo');
mkdirSync(OUT_DIR, { recursive: true });

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) { console.error('ELEVENLABS_API_KEY not set'); process.exit(1); }

const args  = process.argv.slice(2);
const FORCE = args.includes('--force');
const want  = new Set(args.filter(a => !a.startsWith('--')));

// ── voice resolution ──────────────────────────────────────────────────────────
async function resolveVoice() {
  if (process.env.VO_VOICE) return process.env.VO_VOICE;
  const r = await fetch('https://api.elevenlabs.io/v1/voices', {
    headers: { 'xi-api-key': KEY },
  });
  if (!r.ok) throw new Error(`voices list ${r.status}: ${await r.text()}`);
  const { voices } = await r.json();

  const priority = ['AmaraUg', 'Amara', 'Alice', 'Rachel', 'Bella'];
  for (const name of priority) {
    const v = voices.find(v => v.name === name);
    if (v) { console.log(`Voice: ${v.name} (${v.voice_id})`); return v.voice_id; }
  }
  const af = voices.find(v =>
    JSON.stringify(v.labels ?? {}).toLowerCase().includes('african') ||
    JSON.stringify(v.labels ?? {}).toLowerCase().includes('ugandan')
  );
  if (af) { console.log(`Voice (label): ${af.name} (${af.voice_id})`); return af.voice_id; }
  console.log(`Voice (fallback): ${voices[0].name}`); return voices[0].voice_id;
}

const VOICE_ID = await resolveVoice();

// ── text preprocessing ────────────────────────────────────────────────────────
// Convert stage directions in [brackets] to ElevenLabs v3 audio tags where
// possible; strip the rest cleanly.
function prepareText(raw) {
  return raw
    // [whispers] / [low] → <whisper>...</whisper> wrapping the sentence
    .replace(/\[(whisper[a-z ,]*|low)\]\s*/gi, '<whisper>')
    // [dramatic pause, then low] → just a brief pause tag
    .replace(/\[dramatic pause[^\]]*\]\s*/gi, '<break time="1.2s"/>')
    // [building] → remove, let voice_settings handle expressiveness
    .replace(/\[(building|warm[^\]]*|full voice[^\]]*|quietly[^\]]*|beat)\]\s*/gi, '')
    // close any open <whisper> tags at sentence end
    .replace(/<whisper>([^<]+)$/gi, '<whisper>$1</whisper>')
    // remove any remaining [bracketed notes]
    .replace(/\[[^\]]+\]\s*/g, '')
    .trim();
}

// ── generate ──────────────────────────────────────────────────────────────────
for (const line of LINES) {
  if (want.size && !want.has(line.id)) continue;
  const out = join(OUT_DIR, `${line.id}.mp3`);
  if (!FORCE && !want.size && existsSync(out)) continue;

  const text = prepareText(line.text);
  console.log(`[${line.id}] "${text.substring(0, 72)}..."`);

  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_v3',
        voice_settings: {
          stability:        0.28,   // expressive — more variation per line
          similarity_boost: 0.78,
          style:            0.55,   // cinematic warmth
          use_speaker_boost: true,
        },
      }),
    }
  );

  if (!r.ok) {
    const err = await r.text();
    console.error(`FAIL ${line.id} (${r.status}):`, err.slice(0, 300));
    // Don't abort — try the next line
    continue;
  }

  writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  console.log(`  ✓ ${line.id}  (chars: ${r.headers.get('character-cost') ?? '?'})`);
}

console.log('\nVO done. Files in:', OUT_DIR);
