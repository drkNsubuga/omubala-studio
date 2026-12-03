/**
 * assemble.mjs — build the cinematic trailer from all generated assets.
 *
 * Run:  node scripts/trailer/assemble.mjs
 *
 * Outputs:
 *   dist-media/trailer2.mp4          1920×1080  ← YouTube
 *   dist-media/trailer2-vertical.mp4 1080×1920  ← Reels / Shorts
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, TOTAL_DUR } from './script.mjs';
import { buildMusicBed } from './build-music.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR  = join(ROOT, '.demo-cache', 'trailer-v2');
const ASS  = join(DIR, 'ass');       // per-segment subtitle files
const SEGS = join(DIR, 'segs');      // per-segment mp4 files
const SHOTS = join(ROOT, 'assets-src', 'shots');
const OUT  = join(ROOT, 'dist-media');

mkdirSync(ASS,  { recursive: true });
mkdirSync(SEGS, { recursive: true });
mkdirSync(OUT,  { recursive: true });

const W = 1920, H = 1080, FPS = 30;
const FADE = 0.35;

// ─── Helpers ──────────────────────────────────────────────────
function ffp(p) { return relative(ROOT, p).replace(/\\/g, '/'); }

function ff(args, label = '') {
  const r = spawnSync('ffmpeg', ['-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT });
  if (r.status !== 0) {
    console.error(`ffmpeg FAIL ${label}`);
    console.error(r.stderr?.toString().slice(-600));
    throw new Error(`ffmpeg exit ${r.status}`);
  }
}

function probe(file, what = 'duration') {
  const r = spawnSync('ffprobe', ['-v','quiet','-show_entries',`format=${what}`,'-of','csv=p=0', file],
    { stdio: ['ignore','pipe','pipe'], cwd: ROOT });
  return parseFloat(r.stdout?.toString().trim()) || 0;
}

// ─── ASS helpers ──────────────────────────────────────────────
function assTime(ms) {
  const cs = Math.max(0, Math.round(ms / 10));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(cs%100).padStart(2,'0')}`;
}

function writeAss(outFile, dim, events) {
  const { w, h } = dim;
  const lines = [
    '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${w}`, `PlayResY: ${h}`,
    'WrapStyle: 0', 'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    ...events.map(e => `Style: ${e.style},Arial,${e.size},${e.color},${e.color},&H00000000,&H00000000,${e.bold?1:0},0,0,0,100,100,0,0,${e.box?3:1},${e.box?e.outline:0},0,${e.align},${Math.round(w*0.04)},${Math.round(w*0.04)},${e.marginV},1`),
    '', '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...events.map(e => `Dialogue: 0,${assTime(e.startMs)},${assTime(e.endMs)},${e.style},,0,0,0,,${e.text}`),
    '',
  ];
  writeFileSync(outFile, lines.join('\n'));
}

// ─── Title card segment ───────────────────────────────────────
function renderTitleCard(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const dur = scene.dur + 0.1;
  const assFile = join(ASS, `${scene.id}.ass`);
  const events = [];
  events.push({ style: 'Title', size: 100, color: '&H00FFFFFF', bold: 1, box: true, outline: 16, align: 5, marginV: 60, startMs: 400, endMs: (dur-0.4)*1000, text: scene.source.text });
  if (scene.source.sub) events.push({ style: 'Sub', size: 36, color: '&H00BBBBBB', bold: 0, box: true, outline: 10, align: 5, marginV: -60, startMs: 700, endMs: (dur-0.4)*1000, text: scene.source.sub });
  writeAss(assFile, { w: W, h: H }, events);
  ff([
    '-f', 'lavfi', '-i', `color=c=0x060614:s=${W}x${H}:r=${FPS}:d=${dur}`,
    '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`,
    '-vf', `ass=${ffp(assFile)},fade=t=in:st=0:d=${FADE},fade=t=out:st=${dur-FADE}:d=${FADE},format=yuv420p`,
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
    '-c:a', 'aac', '-b:a', '48k', '-t', String(dur), mp4,
  ], scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

// ─── Drum hit transition ──────────────────────────────────────
function renderDrumHit(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const dur = scene.dur;
  const drumWav = join(ROOT, 'assets-src', 'shots', 'hook.wav');
  // White flash at the hit, fading to black
  ff([
    '-f', 'lavfi', '-i', `color=c=white:s=${W}x${H}:r=${FPS}:d=${dur}`,
    '-ss', '0.5', '-t', String(dur), '-i', drumWav,
    '-filter_complex',
    `[0:v]fade=t=in:st=0:d=0.05,fade=t=out:st=0.05:d=${Math.max(0.1,dur-0.1)},format=yuv420p[v];` +
    `[1:a]atrim=0:${dur},afade=t=in:st=0:d=0.02,afade=t=out:st=${Math.max(0.1,dur-0.3)}:d=0.3,aresample=48000[a]`,
    '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '18',
    '-c:a', 'aac', '-b:a', '128k', '-t', String(dur), mp4,
  ], scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

// ─── Build a caption ASS for a footage/image/shot segment ─────
function buildCapAss(scene, segDur) {
  const assFile = join(ASS, `cap_${scene.id}.ass`);
  if (!scene.caption || scene.caption === '...') {
    writeFileSync(assFile, '[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Arial,38,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,3,14,0,2,96,96,70,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n');
    return assFile;
  }
  writeAss(assFile, { w: W, h: H }, [{
    style: 'Cap', size: 40, color: '&H00FFFFFF', bold: 0,
    box: true, outline: 14, align: 2, marginV: 72,
    startMs: 600, endMs: Math.max(600, (segDur - 0.5) * 1000), text: scene.caption,
  }]);
  return assFile;
}

// ─── Image segment (Ken Burns effect) ─────────────────────────
function renderImage(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const imgFile = join(DIR, scene.source.file);
  const voFile  = join(DIR, `vo_${scene.id}.wav`);
  const voDur   = existsSync(voFile) ? probe(voFile) : 0;
  const segDur  = Math.max(scene.dur, voDur + 0.8);
  const frames  = Math.round(segDur * FPS);
  const capAss  = buildCapAss(scene, segDur);

  // Ken Burns: upscale 10%, then slow drift-pan via per-frame crop x
  const vf = [
    `scale=${Math.round(W*1.1)}:${Math.round(H*1.1)}:force_original_aspect_ratio=increase`,
    `crop=${W}:${H}:x='(in_w-${W})*t/${segDur}':y=0`,
    `scale=${W}:${H}`,
    `ass=${ffp(capAss)}`,
    `fade=t=in:st=0:d=${FADE}`,
    `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
    'format=yuv420p',
  ].join(',');

  const args = [
    '-loop', '1', '-t', String(segDur + 0.1), '-i', imgFile,
  ];
  if (existsSync(voFile)) {
    args.push('-i', voFile);
    args.push(
      '-filter_complex',
      `[1:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},` +
      `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0,segDur-0.5)}:d=0.5[aout]`,
      '-vf', vf, '-map', '0:v', '-map', '[aout]',
    );
  } else {
    args.push('-f', 'lavfi', '-t', String(segDur), '-i', 'anullsrc=r=48000:cl=stereo');
    args.push('-vf', vf, '-map', '0:v', '-map', '1:a');
  }
  args.push('-r', String(FPS), '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
            '-c:a', 'aac', '-b:a', '128k', '-t', String(segDur), mp4);
  ff(args, scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

// ─── Footage segment ──────────────────────────────────────────
function renderFootage(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const footFile = join(DIR, scene.source.file);
  const voFile   = join(DIR, `vo_${scene.id}.wav`);
  const voDur    = existsSync(voFile) ? probe(voFile) : 0;
  const footDur  = probe(footFile);
  const segDur   = Math.max(scene.dur, voDur + 0.8, 4);
  const capAss   = buildCapAss(scene, segDur);

  const vf = [
    `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`,
    `ass=${ffp(capAss)}`,
    `fade=t=in:st=0:d=${FADE}`,
    `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
    'format=yuv420p',
  ].join(',');

  const args = ['-stream_loop', '-1', '-t', String(segDur + 0.5), '-i', footFile];
  if (existsSync(voFile)) {
    args.push('-i', voFile);
    args.push(
      '-filter_complex',
      `[1:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},` +
      `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0,segDur-0.5)}:d=0.5[aout]`,
      '-vf', vf, '-map', '0:v', '-map', '[aout]',
    );
  } else {
    args.push('-f', 'lavfi', '-t', String(segDur), '-i', 'anullsrc=r=48000:cl=stereo');
    args.push('-vf', vf, '-map', '0:v', '-map', '1:a');
  }
  args.push('-r', String(FPS), '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
            '-c:a', 'aac', '-b:a', '128k', '-t', String(segDur), mp4);
  ff(args, scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

// ─── App shot segment ─────────────────────────────────────────
// For mobile scenes, overlay a phone frame on a 9:16-cropped version
// of the shot alongside the full 16:9 version side-by-side.
function renderShot(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const shotFile = join(SHOTS, `${scene.source.shot}.webm`);
  const voFile   = join(DIR, `vo_${scene.id}.wav`);
  const voDur    = existsSync(voFile) ? probe(voFile) : 0;
  const [ss, to] = scene.source.use;
  const clipDur  = to - ss;
  const segDur   = Math.max(clipDur, voDur + 0.5);
  const capAss   = buildCapAss(scene, segDur);
  const isPhone  = !!scene.source.phone;

  let vf;
  if (isPhone) {
    // Show full desktop shot on LEFT half, phone-framed 9:16 crop on RIGHT
    // Desktop: scale to 960×540, padded to 960×1080 centered
    // Phone:   crop 405w×720h from centre, scale to 455×810, add rounded dark frame padding
    vf = [
      // Scale source to 1280×720 (it already is)
      `scale=1280:720`,
      // Split into two: desktop half (left) and phone half (right)
      `split=2[desk][phone]`,
      // Desktop half: letterbox to 960×1080
      `[desk]scale=960:540,pad=960:1080:0:270:color=0x060614[dleft]`,
      // Phone half: crop to 9:16 aspect (405×720), add phone bezel padding, scale to 455×810
      `[phone]crop=405:720:437:0,scale=455:810,pad=960:1080:252:135:color=0x060614[dright]`,
      // Stack side by side
      `[dleft][dright]hstack=inputs=2`,
      `ass=${ffp(capAss)}`,
      `fade=t=in:st=0:d=${FADE}`,
      `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
      'format=yuv420p',
    ].join(',');
  } else {
    vf = [
      `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=0x060614`,
      `ass=${ffp(capAss)}`,
      `fade=t=in:st=0:d=${FADE}`,
      `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
      'format=yuv420p',
    ].join(',');
  }

  const args = ['-ss', String(ss), '-t', String(clipDur), '-i', shotFile];
  if (existsSync(voFile)) {
    args.push('-i', voFile);
    args.push(
      '-filter_complex',
      `${isPhone ? '' : ''}[1:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},` +
      `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0,segDur-0.5)}:d=0.5[aout]`,
      '-vf', vf, '-map', '0:v', '-map', '[aout]',
    );
  } else {
    args.push('-f', 'lavfi', '-t', String(segDur), '-i', 'anullsrc=r=48000:cl=stereo');
    args.push('-vf', vf, '-map', '0:v', '-map', '1:a');
  }

  // Also mix in the shot's native instrument audio at low volume if available
  const shotWav = join(SHOTS, `${scene.source.shot}.wav`);
  // (we do this in the final mix stage via the music bed ducking — keep it simple here)

  args.push('-r', String(FPS), '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
            '-c:a', 'aac', '-b:a', '128k', '-t', String(segDur), mp4);
  ff(args, scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

// ─── Dispatch per scene ───────────────────────────────────────
function renderScene(scene) {
  if (scene.source.kind === 'card') return renderTitleCard(scene);
  if (scene.drumHit)                return renderDrumHit(scene);
  if (scene.source.kind === 'image')   return renderImage(scene);
  if (scene.source.kind === 'footage') return renderFootage(scene);
  if (scene.source.kind === 'shot') {
    // For kiro-tour, skip the white opening by starting at 20s
    if (scene.source.shot === 'kiro-tour' && (!scene.source.use || scene.source.use[0] < 20)) {
      const dur = (scene.source.use?.[1] ?? 43) - (scene.source.use?.[0] ?? 0);
      scene = { ...scene, source: { ...scene.source, use: [20, 20 + Math.min(dur, 23)] } };
    }
    return renderShot(scene);
  }
  throw new Error(`Unknown source kind: ${scene.source.kind}`);
}

// ─── Concat + music mix ───────────────────────────────────────
async function assemble(segFiles) {
  const rawMp4   = join(DIR, 'trailer2_raw.mp4');
  const mixedMp4 = join(DIR, 'trailer2_mixed.mp4');
  const finalMp4 = join(OUT, 'trailer2.mp4');

  // Concat list
  const listFile = join(DIR, 'concat2.txt');
  writeFileSync(listFile, segFiles.map(f => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n') + '\n');

  console.log('\n── concat…');
  ff(['-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', rawMp4], 'concat');

  const totalSec = probe(rawMp4);
  console.log(`   raw duration: ${totalSec.toFixed(1)}s`);
  if (totalSec > 179) console.warn(`⚠  ${totalSec.toFixed(1)}s — over 179s limit`);

  console.log('── music mix…');
  const musicFile = await buildMusicBed(totalSec + 2);

  ff([
    '-i', rawMp4, '-i', musicFile,
    '-filter_complex', [
      '[0:a]aresample=48000[voice]',
      '[1:a]aresample=48000,volume=0.42[music]',
      '[voice]asplit=2[va][vb]',
      '[music][vb]sidechaincompress=threshold=0.03:ratio=8:attack=5:release=200:level_sc=1[mducked]',
      '[va][mducked]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1:LRA=11[aout]',
    ].join(';'),
    '-map', '0:v', '-map', '[aout]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    mixedMp4,
  ], 'music mix');

  ff(['-i', mixedMp4, '-c', 'copy', '-movflags', '+faststart', finalMp4], 'faststart');
  return finalMp4;
}

// ─── Vertical 9:16 cut ────────────────────────────────────────
function buildVertical(masterMp4) {
  const out = join(OUT, 'trailer2-vertical.mp4');
  const assFile = join(ASS, 'vert_disc.ass');
  const dur = probe(masterMp4);
  writeAss(assFile, { w: 1080, h: 1920 }, [{
    style: 'Disc', size: 30, color: '&H00BBBBBB', bold: 0,
    box: true, outline: 8, align: 8, marginV: 56,
    startMs: 0, endMs: dur * 1000, text: 'Instrument names and tunings: TBC',
  }]);
  ff([
    '-i', masterMp4,
    '-vf', `crop=1080:1080:420:0,scale=1080:1080,pad=1080:1920:0:420:color=0x060614,ass=${ffp(assFile)},setsar=1,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '22',
    '-c:a', 'copy', '-movflags', '+faststart', out,
  ], 'vertical');
  console.log(`✓  trailer2-vertical.mp4  (${probe(out).toFixed(1)}s)`);
}

// ─── Main ─────────────────────────────────────────────────────
console.log('\n═══ Rendering segments ═══');
const segFiles = SCENES.map(renderScene);

const master = await assemble(segFiles);
const finalDur = probe(master);
const sizeMB = (spawnSync('du', ['-sh', master], { cwd: ROOT }).stdout?.toString().trim() ?? '');
console.log(`\n✓  trailer2.mp4  (${finalDur.toFixed(1)}s, ${sizeMB})`);
buildVertical(master);

// copy thumbnail frame
ff(['-i', master, '-ss', '3', '-frames:v', '1', '-q:v', '2',
    join(OUT, 'trailer2-thumb.jpg')], 'thumb');

console.log('\n══════════════════════════════════════════');
console.log(' dist-media/trailer2.mp4          → YouTube');
console.log(' dist-media/trailer2-vertical.mp4 → Reels/Shorts');
console.log(' dist-media/trailer2-thumb.jpg    → thumbnail');
console.log('══════════════════════════════════════════');
console.log('\nUgandan voice re-dub: upgrade ElevenLabs → AmaraUg (voice ID: haNz8LA7av3gVYwpvWKM)');
