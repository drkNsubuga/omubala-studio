/**
 * Generates African drum background music for the Omubala Studio trailer
 * using ElevenLabs Sound Effects API.
 *
 * Three cues:
 *   music/drums_ceremony.mp3  — Act 1: deep engoma ceremony drums, dark & ritual
 *   music/drums_energetic.mp3 — Act 2: fast African polyrhythm, energetic, Kiroween edge
 *   music/drums_close.mp3     — Act 3: warm, resolving — single drum fading out
 *
 * Usage:  node make_music.mjs
 * Env:    ELEVENLABS_API_KEY
 *
 * Falls back to Kevin MacLeod CC-BY tracks if ElevenLabs fails.
 */
import { existsSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath }  from 'node:url';

const HERE     = dirname(fileURLToPath(import.meta.url));
const MUSIC    = join(HERE, 'music');
const NL_MUSIC = 'e:/Developer/Projects/DRK/DevPost/Kiroween/2026/nine-lives-3d/video/music';
mkdirSync(MUSIC, { recursive: true });

const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) { console.error('ELEVENLABS_API_KEY not set'); process.exit(1); }

const CUES = [
  {
    id:   'drums_ceremony',
    file: 'drums_ceremony.mp3',
    // Ritual opening — dark, slow, single deep log drum with resonance
    prompt: 'Deep Ugandan engoma log drum, single player, slow ceremonial rhythm, low rumble, dark cave reverb, haunting atmosphere, Kiroween horror energy, 60 BPM',
    duration_seconds: 22,
    prompt_influence: 0.4,
  },
  {
    id:   'drums_energetic',
    file: 'drums_energetic.mp3',
    // High-energy polyrhythm for the demo section — fast, exciting, tribal
    prompt: 'African polyrhythmic drum ensemble, engoma and amadinda xylophone rhythm, fast energetic 140 BPM, multiple drummers, traditional Ugandan ceremonial beat, excitement and celebration, spooky electronic undertone for Kiroween',
    duration_seconds: 22,
    prompt_influence: 0.45,
  },
  {
    id:   'drums_close',
    file: 'drums_close.mp3',
    // Warm resolution — softer, fading
    prompt: 'Single Ugandan adungu harp pluck, soft and warm, slow fade, traditional African melody, peaceful resolution after ceremony, distant drums fading, twilight',
    duration_seconds: 16,
    prompt_influence: 0.35,
  },
];

// NL fallback tracks (CC-BY 4.0 Kevin MacLeod) if ElevenLabs fails
const FALLBACKS = {
  drums_ceremony:  'Ossuary_6___Air.mp3',
  drums_energetic: 'Volatile_Reaction.mp3',
  drums_close:     'Crossing_the_Chasm.mp3',
};

for (const cue of CUES) {
  const out = join(MUSIC, cue.file);

  console.log(`\n[${cue.id}] Generating: "${cue.prompt.substring(0, 60)}..."`);

  try {
    const r = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        text:              cue.prompt,
        duration_seconds:  cue.duration_seconds,
        prompt_influence:  cue.prompt_influence,
        output_format:     'mp3_44100_128',
      }),
    });

    if (!r.ok) {
      const err = await r.text();
      throw new Error(`${r.status}: ${err.slice(0, 200)}`);
    }

    writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    console.log(`  ✓ ${cue.file}  (${cue.duration_seconds}s)`);

  } catch (e) {
    console.warn(`  ✗ ElevenLabs failed for ${cue.id}: ${e.message}`);
    console.warn(`  → Falling back to Kevin MacLeod: ${FALLBACKS[cue.id]}`);
    const fb = join(NL_MUSIC, FALLBACKS[cue.id]);
    if (existsSync(fb)) {
      copyFileSync(fb, out);
      console.log(`  ✓ Copied fallback: ${FALLBACKS[cue.id]}`);
    } else {
      console.error(`  ✗ Fallback not found: ${fb}`);
    }
  }
}

console.log('\nMusic done. Files in:', MUSIC);
