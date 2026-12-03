/**
 * gen-assets.mjs — generate all trailer assets (cached, idempotent).
 *   node scripts/trailer/gen-assets.mjs          → runs all stages
 *   node scripts/trailer/gen-assets.mjs vo        → only voice-overs
 *   node scripts/trailer/gen-assets.mjs images   → only Stability images
 *   node scripts/trailer/gen-assets.mjs music     → only Lyria music
 *   node scripts/trailer/gen-assets.mjs footage   → only Pixabay footage
 */
import { writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { SCENES, IMAGE_JOBS, FOOTAGE_QUERIES, VOICE_STYLE, TTS_MODEL, TTS_VOICE, TOTAL_DUR } from './script.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GKEY = process.env.GOOGLE_AI_STUDIO_API_KEY;
const SKEY = process.env.STABILITY_API_KEY;
const PKEY = process.env.PIXABAY_API_KEY;
const DIR = join(ROOT, '.demo-cache', 'trailer-v2');
mkdirSync(DIR, { recursive: true });

const log = (m) => console.log(`  ${m}`);
const done = (f) => existsSync(join(DIR, f)) && statSync(join(DIR, f)).size > 1000;

// ── 1. Gemini TTS ─────────────────────────────────────────────
async function genVo() {
  console.log('\n── Voice-overs (Gemini 2.5 TTS, Charon, East African style)');
  for (const s of SCENES) {
    if (!s.vo) continue;
    const out = join(DIR, `vo_${s.id}.wav`);
    if (existsSync(out) && statSync(out).size > 1000) { log(`skip ${s.id}`); continue; }
    log(`${s.id}…`);
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${GKEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Inline style prefix (the documented "Say cheerfully:" pattern).
          contents: [{
            parts: [{
              text: `TTS with a warm, deep, resonant East African Kenyan-accented voice, slow and proud like a film trailer: ${s.vo}`,
            }],
          }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICE } },
            },
          },
        }),
      }
    );
    if (!r.ok) { console.error(`  ✗ ${s.id}: ${r.status}`, (await r.text()).slice(0, 150)); continue; }
    const j = await r.json();
    const audio = j.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
    if (!audio) { console.error(`  ✗ ${s.id}: no audio`); continue; }
    const buf = Buffer.from(audio.data, 'base64');
    if (audio.mimeType?.includes('wav')) {
      writeFileSync(out, buf);
    } else {
      // raw L16 PCM — wrap into WAV (24 kHz mono s16le)
      const raw = join(DIR, `vo_${s.id}.raw`);
      writeFileSync(raw, buf);
      const r2 = spawnSync('ffmpeg', ['-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', raw, '-ar', '48000', out], { cwd: ROOT });
      if (r2.status !== 0) { console.error(`  ✗ ${s.id} wav wrap`); continue; }
    }
    log(`✓ ${s.id}`);
  }
}

// ── 2. Stability images ───────────────────────────────────────
async function genImages() {
  console.log('\n── Stability images');
  for (const job of IMAGE_JOBS) {
    const out = join(DIR, job.file);
    if (existsSync(out) && statSync(out).size > 50000) { log(`skip ${job.file}`); continue; }
    log(`${job.file} (${job.model})…`);
    const fd = new FormData();
    fd.append('prompt', job.prompt);
    fd.append('output_format', 'png');
    if (job.model === 'sd3') fd.append('model', 'sd3');
    const url = job.model === 'sd3'
      ? 'https://api.stability.ai/v2beta/stable-image/generate/sd3'
      : 'https://api.stability.ai/v2beta/stable-image/generate/core';
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${SKEY}`, Accept: 'image/*' },
      body: fd,
    });
    if (!r.ok) { console.error(`  ✗ ${r.status}`, (await r.text()).slice(0, 200)); continue; }
    writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    log(`✓ ${job.file}`);
  }
}

// ── 3. Lyria music (generateContent) ─────────────────────────
async function genMusic() {
  const out = join(DIR, 'music.wav');
  if (existsSync(out) && statSync(out).size > 100000) { console.log('\n── music (cached)'); return out; }
  console.log('\n── Lyria music bed');
  const prompt = 'Traditional Ugandan instrumental: deep engoma drums with a warm amadinda xylophone interlocking pattern, gentle endere flute answer, slow and hypnotic at 92 BPM, cinematic, night-time atmosphere, proud and emotional, instrumental only';
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
    },
  };
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/lyria-3.5:generateContent?key=${GKEY}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  );
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('  ✗ Lyria:', r.status, JSON.stringify(j).slice(0, 300)); return null; }
  const audio = j.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
  if (!audio) { console.error('  ✗ no audio:', JSON.stringify(j).slice(0, 300)); return null; }
  const buf = Buffer.from(audio.data, 'base64');
  const ext = audio.mimeType?.includes('wav') ? 'wav' : 'raw';
  writeFileSync(out, buf);
  log(`✓ music (mime ${audio.mimeType}, ${buf.length} bytes)`);
  if (ext !== 'wav') {
    // audio/L16 PCM raw — wrap into a WAV header via ffmpeg
    const rawFile = join(DIR, 'music.raw');
    writeFileSync(rawFile, buf);
    const rate = /rate=(\d+)/.exec(audio.mimeType)?.[1] ?? '24000';
    const r2 = spawnSync('ffmpeg', ['-y', '-f', 's16le', '-ar', rate, '-ac', '1', '-i', rawFile, out], { cwd: ROOT });
    if (r2.status !== 0) console.error('  ✗ wav wrap failed');
    else log('✓ wrapped to WAV');
  }
  return out;
}

// ── 4. Pixabay footage ────────────────────────────────────────
async function genFootage() {
  console.log('\n── Pixabay footage');
  for (const job of FOOTAGE_QUERIES) {
    const out = join(DIR, job.file);
    if (existsSync(out) && statSync(out).size > 50000) { log(`skip ${job.file}`); continue; }
    log(`${job.file}…`);
    const r = await fetch(
      `https://pixabay.com/api/videos/?key=${PKEY}&q=${job.q}&per_page=5&video_type=film`
    );
    const j = await r.json();
    const hits = (j.hits ?? [])
      .flatMap(h => Object.values(h.videos ?? {}))
      .filter(v => v?.url)
      .sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
    const pick = hits.find(v => v.width >= 640 && v.width <= 1920) ?? hits[0];
    if (!pick) { console.error('  ✗ no hits for', job.q); continue; }
    const dl = await fetch(pick.url);
    if (!dl.ok) { console.error('  ✗ download', dl.status); continue; }
    writeFileSync(out, Buffer.from(await dl.arrayBuffer()));
    log(`✓ ${job.file} (${pick.width}p)`);
  }
}

// ── main ──────────────────────────────────────────────────────
const stage = process.argv[2] ?? 'all';
const stages = { vo: genVo, images: genImages, music: genMusic, footage: genFootage };
if (stage === 'all') {
  await genVo();
  await genImages();
  const music = await genMusic();
  await genFootage();
  console.log('\nAll assets done. Music:', music ? 'Lyria ✓' : 'FALLBACK (use app WAVs)');
} else {
  await stages[stage]();
}
