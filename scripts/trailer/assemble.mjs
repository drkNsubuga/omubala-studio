/**
 * assemble.mjs — cinematic trailer assembler v2
 *
 * Outputs:
 *   dist-media/trailer2.mp4          1920×1080  ← YouTube
 *   dist-media/trailer2-vertical.mp4 1080×1920  ← Reels / Shorts
 *
 * Safe-area: all text and content kept inside 10% margins on every edge.
 * Fonts: Impact for titles (cinematic), Arial bold for captions.
 * Music: amadinda+engoma rhythm bed (from app WAVs) + ambient dark pad.
 * SFX: single drum-hit transient on scenes marked sfx:'drum-hit'.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, TOTAL_DUR } from './script.mjs';
import { buildMusicBed } from './build-music.mjs';

const ROOT  = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR   = join(ROOT, '.demo-cache', 'trailer-v2');
const ASS   = join(DIR, 'ass');
const SEGS  = join(DIR, 'segs3');   // fresh segs for v3 (new safe-areas)
const SHOTS = join(ROOT, 'assets-src', 'shots');
const OUT   = join(ROOT, 'dist-media');

mkdirSync(ASS,  { recursive: true });
mkdirSync(SEGS, { recursive: true });
mkdirSync(OUT,  { recursive: true });

const W = 1920, H = 1080, FPS = 30;
const FADE = 0.3;

// ── Safe-area: 10% on every edge (TV/mobile safe)
const SA_X = Math.round(W * 0.10);   // 192 px each side
const SA_Y = Math.round(H * 0.10);   // 108 px each side
// Content area: 1536 × 864
const CW = W - SA_X * 2;
const CH = H - SA_Y * 2;

// ── Font names (available via fontconfig on this Windows build of ffmpeg)
const FONT_TITLE = 'Impact';
const FONT_BODY  = 'Arial';

// ── Helpers ───────────────────────────────────────────────────
const ffp = p => relative(ROOT, p).replace(/\\/g, '/');

function ff(args, label = '') {
  const r = spawnSync('ffmpeg', ['-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT });
  if (r.status !== 0) {
    console.error(`\nffmpeg FAIL: ${label}`);
    console.error(r.stderr?.toString().slice(-800));
    throw new Error(`ffmpeg exit ${r.status}`);
  }
}

function probe(file, what = 'duration') {
  const r = spawnSync('ffprobe',
    ['-v','quiet','-show_entries',`format=${what}`,'-of','csv=p=0', file],
    { stdio: ['ignore','pipe','pipe'], cwd: ROOT });
  return parseFloat(r.stdout?.toString().trim()) || 0;
}

// ── ASS time ──────────────────────────────────────────────────
function at(ms) {
  const cs = Math.max(0, Math.round(ms / 10));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(cs%100).padStart(2,'0')}`;
}

// ── Write an ASS file. styleRows = [{name,font,size,color,bold,box,outline,align,marginV}]
//    events = [{style, startMs, endMs, text}]
function writeAss(outFile, dim, styleRows, events) {
  const { w, h } = dim;
  const marginH = Math.round(w * 0.08);
  const hdr = [
    '[Script Info]', 'ScriptType: v4.00+',
    `PlayResX: ${w}`, `PlayResY: ${h}`,
    'WrapStyle: 1',    // word-wrap, no over-width text
    'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, ' +
    'Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, ' +
    'Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    ...styleRows.map(s =>
      `Style: ${s.name},${s.font},${s.size},${s.color},${s.color},` +
      `&H00000000,&H88000000,${s.bold?1:0},0,0,0,100,100,1,0,` +
      `${s.box?3:1},${s.box?(s.outline??12):0},${s.box?1:2},${s.align},` +
      `${marginH},${marginH},${s.marginV},1`
    ),
    '', '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...events.map(e => `Dialogue: 0,${at(e.startMs)},${at(e.endMs)},${e.style},,0,0,0,,${e.text}`),
  ];
  writeFileSync(outFile, hdr.join('\n') + '\n');
}

// ── Build safe-area caption ASS for image/footage/shot scenes
function buildCapAss(id, caption, segDur, dim) {
  const f = join(ASS, `cap3_${id}.ass`);
  const { w, h } = dim;
  const marginV = Math.round(h * 0.10);  // 10% from bottom
  if (!caption || caption === '...') {
    // Empty events file so ass= filter still works
    writeAss(f, dim,
      [{ name:'Cap', font:FONT_BODY, size:36, color:'&H00FFFFFF', bold:1, box:true, outline:12, align:2, marginV }],
      []
    );
    return f;
  }
  writeAss(f, dim,
    [{ name:'Cap', font:FONT_BODY, size:Math.round(h*0.038), color:'&H00FFFFFF', bold:1, box:true, outline:12, align:2, marginV }],
    [{ style:'Cap', startMs:600, endMs:(segDur-0.4)*1000, text: caption }]
  );
  return f;
}

// ── SFX: extract 0.3 s drum transient from hook.wav
function getSfxWav() {
  const sfx = join(DIR, 'sfx_hit.wav');
  if (!existsSync(sfx)) {
    ff(['-ss','0.1','-t','0.35','-i', join(SHOTS,'hook.wav'),
        '-af','volume=1.8', sfx], 'sfx');
  }
  return sfx;
}

// ── Ambient dark pad synth (lavfi) — low drone under the music
function getAmbientWav(totalSec) {
  const amb = join(DIR, 'ambient.wav');
  if (existsSync(amb)) return amb;
  // 60 Hz sine + 90 Hz sine, very quiet, panned centre
  ff([
    '-f','lavfi','-i',
    `aevalsrc=0.08*sin(2*PI*60*t)+0.05*sin(2*PI*90*t):c=stereo:s=48000:d=${totalSec+2}`,
    '-af',`afade=t=in:st=0:d=3,afade=t=out:st=${totalSec-2}:d=4,volume=0.4`,
    amb
  ], 'ambient');
  return amb;
}

// ─────────────────────────────────────────────────────────────
// SEGMENT RENDERERS
// ─────────────────────────────────────────────────────────────

function renderTitleCard(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const dur = scene.dur + 0.1;
  const assFile = join(ASS, `title3_${scene.id}.ass`);
  const marginV = Math.round(H * 0.42);  // vertically centred minus font
  const marginSub = Math.round(H * 0.52);
  const events = [
    { style:'Title', startMs:300, endMs:(dur-0.3)*1000, text: scene.source.text },
  ];
  if (scene.source.sub) {
    events.push({ style:'Sub', startMs:500, endMs:(dur-0.3)*1000, text: scene.source.sub });
  }
  writeAss(assFile, { w:W, h:H }, [
    { name:'Title', font:FONT_TITLE, size:110, color:'&H00FFFFFF', bold:1, box:false, outline:0, align:5, marginV: 0 },
    { name:'Sub',   font:FONT_BODY,  size:38,  color:'&H00BBBBBB', bold:0, box:true,  outline:10, align:2, marginV: SA_Y },
  ], events);

  ff([
    '-f','lavfi','-i',`color=c=0x060614:s=${W}x${H}:r=${FPS}:d=${dur}`,
    '-f','lavfi','-i','anullsrc=r=48000:cl=stereo',
    '-vf',`ass=${ffp(assFile)},` +
          `fade=t=in:st=0:d=${FADE},fade=t=out:st=${dur-FADE}:d=${FADE},` +
          'format=yuv420p',
    '-map','0:v','-map','1:a',
    '-c:v','libx264','-preset','fast','-crf','20',
    '-c:a','aac','-b:a','48k','-t',String(dur), mp4,
  ], scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

function renderDrumHit(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const dur = scene.dur;
  const sfx = getSfxWav();
  ff([
    '-f','lavfi','-i',`color=c=white:s=${W}x${H}:r=${FPS}:d=${dur}`,
    '-i', sfx,
    '-filter_complex',
    `[0:v]fade=t=in:st=0:d=0.04,fade=t=out:st=0.08:d=${Math.max(0.1,dur-0.1)},format=yuv420p[v];` +
    `[1:a]aresample=48000,apad=whole_dur=${dur},atrim=0:${dur},` +
    `afade=t=out:st=${Math.max(0.1,dur-0.3)}:d=0.3[a]`,
    '-map','[v]','-map','[a]',
    '-c:v','libx264','-preset','fast','-crf','18',
    '-c:a','aac','-b:a','128k','-t',String(dur), mp4,
  ], scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

function renderImage(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const imgFile = join(DIR, scene.source.file);
  const voFile  = join(DIR, `vo_${scene.id}.wav`);
  const sfxFile = scene.sfx === 'drum-hit' ? getSfxWav() : null;
  const voDur   = existsSync(voFile) ? probe(voFile) : 0;
  const segDur  = Math.max(scene.dur, voDur + 0.8);
  const capAss  = buildCapAss(scene.id, scene.caption, segDur, { w:W, h:H });

  // AI images: fill full frame with cover-fit (they're portrait or landscape AI stills)
  // Then vignette edges slightly so captions are readable
  const vf = [
    `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`,
    `vignette=PI/5`,
    `ass=${ffp(capAss)}`,
    `fade=t=in:st=0:d=${FADE}`,
    `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
    'format=yuv420p',
  ].join(',');

  const args = ['-loop','1','-t',String(segDur+0.1),'-i', imgFile];
  let nextInputIdx = 1;
  const voIdx  = existsSync(voFile)  ? (args.push('-i', voFile),  nextInputIdx++) && (nextInputIdx-1) : -1;
  const sfxIdx = sfxFile             ? (args.push('-i', sfxFile), nextInputIdx++) && (nextInputIdx-1) : -1;

  if (voIdx < 0 && sfxIdx < 0) {
    args.push('-f','lavfi','-t',String(segDur),'-i','anullsrc=r=48000:cl=stereo');
    args.push('-vf', vf, '-map','0:v','-map',`${nextInputIdx}:a`);
  } else if (voIdx >= 0 && sfxIdx < 0) {
    args.push(
      '-filter_complex',
      `[${voIdx}:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},` +
      `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0,segDur-0.5)}:d=0.5[aout]`,
      '-vf', vf, '-map','0:v','-map','[aout]',
    );
  } else if (voIdx >= 0 && sfxIdx >= 0) {
    args.push(
      '-filter_complex',
      `[${voIdx}:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},` +
      `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0,segDur-0.5)}:d=0.5[vo];` +
      `[${sfxIdx}:a]aresample=48000,adelay=200|200,volume=0.6[sx];` +
      `[vo][sx]amix=inputs=2:duration=first:normalize=0[aout]`,
      '-vf', vf, '-map','0:v','-map','[aout]',
    );
  } else {
    // sfx only, no vo
    args.push(
      '-filter_complex',
      `[${sfxIdx}:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},volume=0.6[aout]`,
      '-vf', vf, '-map','0:v','-map','[aout]',
    );
  }
  args.push('-r',String(FPS),'-c:v','libx264','-preset','fast','-crf','20',
            '-c:a','aac','-b:a','128k','-t',String(segDur), mp4);
  ff(args, scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

function renderFootage(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }
  const foot   = join(DIR, scene.source.file);
  const voFile = join(DIR, `vo_${scene.id}.wav`);
  const voDur  = existsSync(voFile) ? probe(voFile) : 0;
  const segDur = Math.max(scene.dur, voDur + 0.5, 4);
  const capAss = buildCapAss(scene.id, scene.caption, segDur, { w:W, h:H });

  // Fill frame, crop to W×H, keep content in safe area visually (footage fills anyway)
  const vf = [
    `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`,
    // Dark vignette to push edges darker so captions sit on darker bg
    `vignette=PI/4`,
    `ass=${ffp(capAss)}`,
    `fade=t=in:st=0:d=${FADE}`,
    `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
    'format=yuv420p',
  ].join(',');

  const args = ['-stream_loop','-1','-t',String(segDur+0.5),'-i', foot];
  if (existsSync(voFile)) {
    args.push('-i', voFile,
      '-filter_complex',
      `[1:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},` +
      `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0,segDur-0.5)}:d=0.5[aout]`,
      '-vf', vf, '-map','0:v','-map','[aout]',
    );
  } else {
    args.push('-f','lavfi','-t',String(segDur),'-i','anullsrc=r=48000:cl=stereo',
      '-vf', vf, '-map','0:v','-map','1:a');
  }
  args.push('-r',String(FPS),'-c:v','libx264','-preset','fast','-crf','20',
            '-c:a','aac','-b:a','128k','-t',String(segDur), mp4);
  ff(args, scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

function renderShot(scene) {
  const mp4 = join(SEGS, `${scene.id}.mp4`);
  if (existsSync(mp4)) { console.log(`  skip ${scene.id}`); return mp4; }

  // For kiro-tour, start at 20s to skip the white panel
  let use = scene.source.use ?? [0, 15];
  if (scene.source.shot === 'kiro-tour' && use[0] < 20) {
    const len = use[1] - use[0];
    use = [20, 20 + Math.min(len, 23)];
  }

  const shotFile = join(SHOTS, `${scene.source.shot}.webm`);
  const voFile   = join(DIR, `vo_${scene.id}.wav`);
  const sfxFile  = scene.sfx === 'drum-hit' ? getSfxWav() : null;
  const voDur    = existsSync(voFile) ? probe(voFile) : 0;
  const [ss, to] = use;
  const clipDur  = to - ss;
  const segDur   = Math.max(clipDur, voDur + 0.5);
  const capAss   = buildCapAss(scene.id, scene.caption, segDur, { w:W, h:H });
  const isPhone  = !!scene.source.phone;

  let vf;
  if (isPhone) {
    // Left panel: desktop 16:9 scaled to 48% width, right panel: 9:16 crop phone view
    // Both kept within safe area; black gap between panels
    // Desktop: source → scale to 920×518 → pad to 920×1080 centre
    // Phone:   source → crop 405×720 from centre → scale to 455×810 → pad to 920×1080
    // Combined: hstack → 1840×1080 → pad to 1920×1080 (40px black each side = safe)
    const dW = 920, dH = Math.round(dW * 9/16);   // 920×518
    const pCropW = Math.round(1280 * 405/1280);    // 405
    const pCropX = Math.round((1280 - pCropW) / 2);
    const pScaleH = Math.round(455 * 16/9);        // 810

    vf = [
      `scale=1280:720`,
      `split=2[desk][phon]`,
      `[desk]scale=${dW}:${dH},pad=${dW}:${H}:0:(${H}-${dH})/2:color=0x060614[dleft]`,
      `[phon]crop=${pCropW}:720:${pCropX}:0,scale=455:${pScaleH},` +
        `pad=${dW}:${H}:(${dW}-455)/2:(${H}-${pScaleH})/2:color=0x060614[dright]`,
      `[dleft][dright]hstack=inputs=2`,
      // 1840 wide → pad 40px each side → 1920 (safe area)
      `pad=${W}:${H}:40:0:color=0x060614`,
      `ass=${ffp(capAss)}`,
      `fade=t=in:st=0:d=${FADE}`,
      `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
      'format=yuv420p',
    ].join(',');
  } else {
    // Standard: scale shot to W×H with letterbox within safe area
    vf = [
      `scale=${CW}:${CH}:force_original_aspect_ratio=decrease`,
      `pad=${CW}:${CH}:(ow-iw)/2:(oh-ih)/2:color=0x060614`,
      `pad=${W}:${H}:${SA_X}:${SA_Y}:color=0x060614`,
      `ass=${ffp(capAss)}`,
      `fade=t=in:st=0:d=${FADE}`,
      `fade=t=out:st=${Math.max(0,segDur-FADE)}:d=${FADE}`,
      'format=yuv420p',
    ].join(',');
  }

  const args = ['-ss',String(ss),'-t',String(clipDur+0.1),'-i', shotFile];
  const mixParts = [];

  if (existsSync(voFile)) {
    args.push('-i', voFile);
    mixParts.push(`[1:a]aresample=48000,apad=whole_dur=${segDur},atrim=0:${segDur},` +
      `afade=t=in:st=0:d=0.3,afade=t=out:st=${Math.max(0,segDur-0.5)}:d=0.5[vo]`);
  }
  if (sfxFile) {
    args.push('-i', sfxFile);
    const idx = existsSync(voFile) ? 2 : 1;
    mixParts.push(`[${idx}:a]aresample=48000,adelay=100|100,volume=0.7[sx]`);
  }

  if (mixParts.length === 0) {
    args.push('-f','lavfi','-t',String(segDur),'-i','anullsrc=r=48000:cl=stereo',
      '-vf', vf, '-map','0:v','-map','1:a');
  } else {
    const labels = mixParts.map((p,i) => p.includes('[vo]') ? '[vo]' : '[sx]');
    const hasVo = mixParts.some(p => p.includes('[vo]'));
    const hasSx = mixParts.some(p => p.includes('[sx]'));
    let mixFilter;
    if (hasVo && hasSx) {
      mixFilter = mixParts.join(';') + ';[vo][sx]amix=inputs=2:duration=first:normalize=0[aout]';
    } else {
      const lbl = hasVo ? 'vo' : 'sx';
      mixFilter = mixParts.join(';') + `;[${lbl}]anull[aout]`;
    }
    args.push('-filter_complex', mixFilter, '-vf', vf, '-map','0:v','-map','[aout]');
  }

  args.push('-r',String(FPS),'-c:v','libx264','-preset','fast','-crf','20',
            '-c:a','aac','-b:a','128k','-t',String(segDur), mp4);
  ff(args, scene.id);
  console.log(`  ✓ ${scene.id}`);
  return mp4;
}

function renderScene(scene) {
  if (scene.source.kind === 'card')    return renderTitleCard(scene);
  if (scene.drumHit)                   return renderDrumHit(scene);
  if (scene.source.kind === 'image')   return renderImage(scene);
  if (scene.source.kind === 'footage') return renderFootage(scene);
  if (scene.source.kind === 'shot')    return renderShot(scene);
  throw new Error(`Unknown kind: ${scene.source.kind}`);
}

// ─────────────────────────────────────────────────────────────
// ASSEMBLE
// ─────────────────────────────────────────────────────────────
async function assemble(segFiles) {
  const rawMp4   = join(DIR, 'trailer3_raw.mp4');
  const mixedMp4 = join(DIR, 'trailer3_mixed.mp4');
  const finalMp4 = join(OUT, 'trailer2.mp4');

  const listFile = join(DIR, 'concat3.txt');
  writeFileSync(listFile,
    segFiles.map(f => `file '${f.replace(/\\/g,'/').replace(/'/g,"'\\''")}'\n`).join('')
  );

  console.log('\n── concat…');
  ff(['-f','concat','-safe','0','-i',listFile,'-c','copy', rawMp4], 'concat');

  const totalSec = probe(rawMp4);
  console.log(`   raw duration: ${totalSec.toFixed(1)}s`);
  if (totalSec > 179) console.warn(`⚠  ${totalSec.toFixed(1)}s — over 179s limit`);

  console.log('── music + ambient mix…');
  const musicFile = await buildMusicBed(totalSec + 2);
  const ambFile   = getAmbientWav(totalSec);

  ff([
    '-i', rawMp4,
    '-i', musicFile,
    '-i', ambFile,
    '-filter_complex', [
      '[0:a]aresample=48000[voice]',
      // rhythm bed, ducked under voice
      '[1:a]aresample=48000,volume=0.38[music]',
      // dark ambient pad, very quiet
      '[2:a]aresample=48000,volume=0.18[amb]',
      '[voice]asplit=2[va][vb]',
      '[music][vb]sidechaincompress=threshold=0.03:ratio=8:attack=5:release=200:level_sc=1[mducked]',
      '[va][mducked][amb]amix=inputs=3:duration=first:normalize=0,loudnorm=I=-14:TP=-1:LRA=11[aout]',
    ].join(';'),
    '-map','0:v','-map','[aout]',
    '-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000',
    mixedMp4,
  ], 'music mix');

  ff(['-i', mixedMp4, '-c','copy','-movflags','+faststart', finalMp4], 'faststart');
  return finalMp4;
}

// ─────────────────────────────────────────────────────────────
// VERTICAL 9:16
// ─────────────────────────────────────────────────────────────
function buildVertical(masterMp4) {
  const out = join(OUT, 'trailer2-vertical.mp4');
  const assFile = join(ASS, 'vert3_disc.ass');
  const dur = probe(masterMp4);
  // Safe-area: 15% margins for vertical
  const vm = 108; // 1920 * 0.056
  writeAss(assFile, { w:1080, h:1920 }, [
    { name:'Disc', font:FONT_BODY, size:28, color:'&H00BBBBBB', bold:0,
      box:true, outline:8, align:8, marginV: vm },
  ], [
    { style:'Disc', startMs:0, endMs:dur*1000, text:'Instrument names and tunings: TBC' },
  ]);
  ff([
    '-i', masterMp4,
    // Centre-crop a 1080×1080 square, then letterbox to 1080×1920
    '-vf', [
      'crop=1080:1080:420:0',
      'scale=1080:1080',
      'pad=1080:1920:0:420:color=0x060614',
      `ass=${ffp(assFile)}`,
      'setsar=1',
      'format=yuv420p',
    ].join(','),
    '-c:v','libx264','-preset','fast','-crf','22',
    '-c:a','copy','-movflags','+faststart', out,
  ], 'vertical');
  console.log(`✓  trailer2-vertical.mp4  (${probe(out).toFixed(1)}s)`);
}

// ─────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────
console.log('\n═══ Rendering segments (v3 — safe areas, Impact fonts, SFX) ═══');
const segFiles = SCENES.map(renderScene);

const master = await assemble(segFiles);
console.log(`\n✓  trailer2.mp4  (${probe(master).toFixed(1)}s, ${Math.round(probe(master,'size')/(1024*1024))}MB)`);
buildVertical(master);

// Thumbnail
ff(['-i', master, '-ss','4','-frames:v','1','-q:v','2','-update','1',
    join(OUT,'trailer2-thumb.jpg')], 'thumb');

console.log('\n════════════════════════════════════════════════');
console.log(' dist-media/trailer2.mp4          → YouTube');
console.log(' dist-media/trailer2-vertical.mp4 → Reels/Shorts');
console.log(' dist-media/trailer2-thumb.jpg    → thumbnail');
console.log('════════════════════════════════════════════════');
