/**
 * Generates voice-over MP3s for each scene in docs/demo-story.json
 * using ElevenLabs TTS (George — warm British narrator).
 * Outputs to .demo-cache/voice_<id>.mp3 and writes .demo-cache/durations.json.
 *
 * Usage: node scripts/gen-voiceover.mjs
 * Requires: ELEVENLABS_API_KEY in environment.
 *
 * Note: a Ugandan-accented re-dub is planned once the ElevenLabs account is
 * upgraded to Starter ($5) which unlocks AmaraUg / Solomon from the voice library.
 */
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STORY_PATH = join(ROOT, 'docs', 'demo-story.json');
const CACHE_DIR = join(ROOT, '.demo-cache');
const DURATIONS_PATH = join(CACHE_DIR, 'durations.json');

const MODEL = 'eleven_turbo_v2_5';

async function main() {
  if (!process.env.ELEVENLABS_API_KEY) {
    console.error('ELEVENLABS_API_KEY not set'); process.exit(1);
  }

  const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });

  // Resolve voices — SDK may return { voices: [...] } or the array directly
  console.log('Fetching voices...');
  const raw = await client.voices.getAll();
  const allVoices = Array.isArray(raw) ? raw : (raw.voices ?? []);
  console.log('Available:', allVoices.map(v => `${v.name}|${v.voice_id}`).join(', '));

  // Pick George (warm storytelling narrator); fallback to first male narrative voice
  let voice = allVoices.find(v => (v.name ?? '').startsWith('George'));
  if (!voice) voice = allVoices.find(v => v.labels?.use_case === 'narrative_story');
  if (!voice) voice = allVoices.find(v => v.labels?.gender === 'male');
  if (!voice) voice = allVoices[0];

  const voiceId = voice.voice_id ?? voice.voiceId ?? voice.id;
  if (!voiceId) { console.error('Could not resolve voice_id for', voice.name); process.exit(1); }
  console.log(`\nUsing: ${voice.name} (${voiceId})\n`);

  const story = JSON.parse(readFileSync(STORY_PATH, 'utf8'));
  mkdirSync(CACHE_DIR, { recursive: true });

  const durations = {};

  for (const scene of story.scenes) {
    const outPath = join(CACHE_DIR, `voice_${scene.id}.mp3`);
    console.log(`[${scene.id}] "${scene.voiceover.substring(0, 70)}..."`);

    const response = await client.textToSpeech.convert(voiceId, {
      text: scene.voiceover,
      modelId: MODEL,
      voiceSettings: {
        stability: 0.55,
        similarityBoost: 0.80,
        style: 0.20,
        useSpeakerBoost: true,
      },
    });

    const chunks = [];
    for await (const chunk of response) chunks.push(chunk);
    const buf = Buffer.concat(chunks);
    writeFileSync(outPath, buf);

    // Rough duration estimate from MP3 bitrate (overwritten by pipeline's exact measurement)
    const estimatedMs = (buf.length / (128 * 1024 / 8)) * 1000;
    durations[scene.id] = estimatedMs;
    console.log(`  ✓ ${buf.length} bytes (~${(estimatedMs / 1000).toFixed(1)}s) → ${outPath}`);
  }

  writeFileSync(DURATIONS_PATH, JSON.stringify(durations, null, 2));
  console.log('\nAll done. Durations →', DURATIONS_PATH);
  console.log('\nTo re-dub with a Ugandan voice (AmaraUg / Solomon):');
  console.log('  Upgrade ElevenLabs to Starter, then set VOICE_ID=haNz8LA7av3gVYwpvWKM and re-run.');
}

main().catch(err => { console.error(err); process.exit(1); });
