/**
 * Omubala Studio — trailer composer
 *
 * Assembles the final trailer from:
 *   - clips/*.mp4   (Playwright screen captures)
 *   - vo/*.mp3      (ElevenLabs Ugandan-accent voice-over)
 *   - assets/*      (overlays, frames, kiro panels)
 *   - music/*       (CC0 / CC-BY background score)
 *
 * Output: OmubalaStudio_trailer.mp4  (1920×1080, 30 fps, ~2:30, <3:00)
 *
 * Modelled on the Nine Lives compose2.mjs pipeline.
 * Run from this directory:
 *   node compose.mjs
 *
 * Requires: ffmpeg + ffprobe on PATH, node ≥ 20, fonts/ dir with:
 *   cinzel-normal-600.ttf  (Cinzel SemiBold)
 *   im-fell-english.ttf    (IM Fell English Regular)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const W = 1920, H = 1080, FPS = 30;
const B = join(HERE, 'build/');
mkdirSync(B, { recursive: true });

const ff  = (args) => execFileSync('ffmpeg',  ['-y', '-v', 'error', ...args], { stdio: 'inherit', cwd: HERE });
const dur = (f)    => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

// ── voice-over timing ───────────────────────────────────────────────────────
const LINES   = JSON.parse(readFileSync(join(HERE, 'lines.json'), 'utf8'));
const VO_DURS = Object.fromEntries(
  LINES.map(l => {
    const f = join(HERE, 'vo', `${l.id}.mp3`);
    return [l.id, existsSync(f) ? dur(f) : 3.5]; // fallback 3.5 s while missing
  })
);
const VO_TEXT = Object.fromEntries(
  LINES.map(l => [l.id, l.text.replace(/\[[^\]]+\]\s*/g, '')])
);

// ── ASS subtitle helpers ────────────────────────────────────────────────────
const ass = [];
const sec = s => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const x = (s % 60).toFixed(2).padStart(5, '0');
  return `${h}:${String(m).padStart(2,'0')}:${x}`;
};
const ev = (a, b, style, text) => ass.push(`Dialogue: 0,${sec(a)},${sec(b)},${style},,0,0,0,,${text}`);

// Colour palette
const GOLD   = '&H6FC2F0&';   // warm gold (ASS BGR hex)
const VIOLET = '&HFF9C9B&';   // spirit violet
const BONE   = '&HD6E4E9&';   // off-white
const EMBER  = '&H4A88E0&';   // orange ember
const TEAL   = '&HD2E38F&';   // teal kicker

// Helpers
function panel(a, b, layout, kicker, title, body, k = TEAL) {
  const big = layout === 'full' ? 84 : layout === 'desktop' ? 60 : 74;
  const st  = layout === 'full' ? 'Lower' : layout === 'desktop' ? 'PanelD' : 'PanelP';
  ev(a + 0.1, b - 0.05, st,
    `{\\fad(250,200)}{\\fnCinzel SemiBold\\fs28\\c${k}\\fsp7}${kicker}`
    + `\\N{\\fs14} \\N{\\fs${big}\\c${GOLD}\\fsp1\\blur1}${title}`
    + (body ? `\\N{\\fs16} \\N{\\fnIM Fell English\\fs${layout === 'desktop' ? 38 : 42}\\c${BONE}\\fsp0\\blur0}${body}` : '')
  );
}

function subs(id, at, style) {
  const words = VO_TEXT[id].split(' ');
  const d     = VO_DURS[id];
  const chunks = [];
  let cur = [];
  for (const w of words) {
    cur.push(w);
    if (cur.join(' ').length > 32 || /[.!?:]$/.test(w) || /\.\.\.$/.test(w)) {
      chunks.push(cur.join(' ')); cur = [];
    }
  }
  if (cur.length) chunks.push(cur.join(' '));
  const total = chunks.reduce((a, c) => a + c.length, 0);
  let t = at;
  for (const c of chunks) {
    const len = (c.length / total) * d;
    ev(t, t + len, style, c);
    t += len;
  }
}

// ── shot/VO timeline ────────────────────────────────────────────────────────
const shots = [];
const voAt  = [];
const fxList = [];
const music  = [];
let T = 0;

const say  = (id, at, style)        => { voAt.push({ id, at }); subs(id, at, style); return at + VO_DURS[id]; };
const clip = (layout, name, from, d, speed = 1, extra = {}) => {
  shots.push({ kind: 'clip', layout, clip: name, from, dur: d, speed, start: T, ...extra });
  T += d;
};
const hit    = (at, v = 0.8) => fxList.push({ file: 'assets/sfx_hit.mp3',    at, vol: v });
const whoosh = (at, v = 0.5) => fxList.push({ file: 'assets/sfx_whoosh.mp3', at, vol: v });
const bell   = (at, v = 0.6) => fxList.push({ file: 'assets/sfx_bell.mp3',   at, vol: v });

// ── ACT 1: hook + problem (dark ambient) ───────────────────────────────────
const act1 = T;

// 1a. Cold open — dark stage, drum tap, glow (phone portrait, 8 s)
clip('phone', 'hook', 0.4, 8.5);
say('h01', 1.5, 'SubC');

// 1b. Silence + hard cut
shots.push({ kind: 'black', start: T, dur: 0.6 }); hit(T, 0.95); T += 0.6;

// 1c. Stat cards — the problem
{
  const s = T;
  const a = s + 0.3;
  const b = a + VO_DURS.h02 + 0.5;
  const c = b + VO_DURS.h03 + 0.5;
  const e = c + VO_DURS.h04 + 0.5;
  const end = e + VO_DURS.h05 + 0.6;

  shots.push({ kind: 'card', bg: 'stage_full', bgFrom: 1.0, bgSpeed: 0.25, start: s, dur: end - s });

  say('h02', a, 'SubC');
  ev(a, b - 0.05, 'Card',
    `{\\fad(300,200)}{\\fnCinzel SemiBold\\fs34\\c${TEAL}\\fsp8}MUSIC MOVES THROUGH US\\N`
    + `{\\fs150\\c${GOLD}\\fsp4}TOGETHER\\N`
    + `{\\fnIM Fell English\\fs44\\c${BONE}\\fsp0}The engoma. The amadinda. The adungu. Still played today.`
  );

  hit(b, 0.75);
  say('h03', b + 0.15, 'SubC');
  ev(b, c - 0.05, 'Card',
    `{\\fad(200,200)\\fnCinzel SemiBold\\fs52\\c${BONE}\\fsp8}ONE INSTRUMENT\\N`
    + `{\\fnIM Fell English\\fs42\\c${EMBER}\\fsp0}costs more than a family spends in a month`
  );

  hit(c, 0.75);
  say('h04', c + 0.15, 'SubC');
  ev(c, e - 0.05, 'Card',
    `{\\fad(200,250)}{\\fnCinzel SemiBold\\fs140\\c${EMBER}}50\\N`
    + `{\\fs46\\c${BONE}\\fsp6}STUDENTS. ONE PHONE. NO INSTRUMENT.\\N`
    + `{\\fnIM Fell English\\fs44\\fsp0}A music teacher in Kampala.`
  );

  whoosh(e, 0.45);
  say('h05', e + 0.1, 'SubC');
  const m = e + 0.1 + VO_DURS.h05 * 0.5;
  ev(e + 0.1, m, 'Card',
    `{\\fad(250,150)\\fnCinzel SemiBold\\fs88\\c${BONE}}What if the phone you carry`
  );
  ev(m, end, 'Card',
    `{\\fad(150,0)\\fnCinzel SemiBold\\fs88\\c${BONE}}could become the {\\c${GOLD}}instrument?`
  );
  T = end;
}

music.push({ file: 'music/dark_ambient.mp3', at: act1, dur: T - act1, vol: 0.50, fadeIn: 1.5, fadeOut: 0.8 });

// Hard cut to title
shots.push({ kind: 'black', start: T, dur: 0.5 }); T += 0.5;

// ── ACT 2: title + demo ─────────────────────────────────────────────────────
const act2 = T;

// 2a. Title card
{
  const s = T, titleD = 5.0;
  shots.push({ kind: 'title', start: s, dur: titleD });
  hit(s, 1.0);
  bell(s + 0.4, 0.75);
  ev(s + 0.5, s + titleD - 0.05, 'Card',
    `{\\fad(600,250)\\fnCinzel SemiBold\\fs140\\c${GOLD}\\fsp6\\blur2}OMUBALA STUDIO\\N`
    + `{\\fs46\\c${VIOLET}\\fsp18\\blur0}PLAY YOUR HERITAGE`
  );
  say('d01', s + 0.6, 'SubC');
  T += titleD;

  // Both screen sizes
  const restD = s + 0.6 + VO_DURS.d01 + 0.6 - T;
  if (restD > 0) {
    shots.push({ kind: 'clip', layout: 'desktop', clip: 'stage_full', from: 0.5, dur: restD, speed: 1, start: T });
    ev(T + 0.1, T + restD, 'Top',
      `{\\fad(300,200)\\fnCinzel SemiBold\\fs30\\c${TEAL}\\fsp8}PHONE OR DESKTOP  ·  WORKS OFFLINE  ·  NO DOWNLOAD`
    );
    T += restD;
  }
}

// 2b. Demo sections
const DEMO = [
  // [voId, [[layout, clip, from, speed, shareOfDur?], ...], kicker, title, body]
  ['d02', [['phone', 'play_multi', 0.3, 1.2]], 'PLAY', 'Tap. Layer. Play.', 'Multi-touch on phone. Both hands on a keyboard. Up to three instruments at once.'],
  ['d03', [['desktop', 'dancers', 0.4, 1.0]], 'THE STAGE REACTS', 'Spirit dancers follow you', 'Generic animated dancers, louder in the groove, calmer when you play soft. Not traditional dance.'],
  ['d04', [['phone', 'learn', 0.5, 1.1]], 'LEARN', 'Next note glows', 'Practice exercises, TBC. Perfect, good or miss. Play at your own speed.'],
  ['d05', [['phone', 'record', 0.3, 1.0]], 'CREATE', 'Record. Loop. Keep.', 'Up to eight layers. Download or share. Everything stays on your device.'],
  ['d06', [['phone', 'tbc_about', 0.2, 1.0]], 'HONEST BY DESIGN', 'Everything is TBC', 'Names, tunings, lessons, garment shapes. All marked. None claimed as fact.'],
];

for (const [id, parts, kicker, title, body] of DEMO) {
  const s = T;
  const totalD = VO_DURS[id] + 1.1;
  let left = totalD;

  parts.forEach(([layout, name, from, speed, share], i) => {
    const pd = (i === parts.length - 1) ? left : Math.round(totalD * share * FPS) / FPS;
    const ps = T;
    shots.push({ kind: 'clip', layout, clip: name, from, dur: pd, speed, start: ps });
    panel(ps, ps + pd, layout, kicker, title, body);
    if (i > 0) whoosh(ps, 0.3);
    T += pd;
    left -= pd;
  });

  say(id, s + 0.25, parts[0][0] === 'desktop' ? 'SubD' : 'SubP');
}

music.push({ file: 'music/upbeat_groove.mp3', at: act2, dur: T - act2, vol: 0.45, fadeIn: 0.1, fadeOut: 1.0 });

// ── ACT 3: Kiro + close ─────────────────────────────────────────────────────
const act3 = T;
hit(T, 0.65);

const KIRO_CARDS = [
  ['k01', 'kiro_spec.png',    'BUILT WITH KIRO',       'Spec first',              '5 iterations. Requirements, design, tasks — before any code.'],
  ['k02', 'kiro_hooks.png',   'AGENT HOOKS',           'Tests on every save',     '6 hooks: tests, data, accessibility, budget, docs, Devpost sync.'],
  ['k03', 'kiro_tests.png',   'PROPERTY-BASED TESTING','468 tests · 90 properties','Each runs 100 random inputs. Found 3 code bugs before the UI existed.'],
  ['k04', 'kiro_culture.png', 'STEERING FOR CULTURE',  'Honest, by default',      '4 always-on steering files. 1 custom TBC-reviewer agent. Zero invented consultants.'],
];

for (const [id, img, kicker, title, body] of KIRO_CARDS) {
  const s = T;
  const d = VO_DURS[id] + 0.9;
  shots.push({ kind: 'kiro', img, id, start: s, dur: d });
  say(id, s + 0.25, 'SubD');
  panel(s, s + d, 'desktop', kicker, title, body, VIOLET);
  T += d;
}

// 3c. Close
{
  whoosh(T, 0.4);
  const s = T, closeD = 7.0;
  shots.push({ kind: 'clip', layout: 'full', clip: 'stage_full', from: 2.0, dur: closeD, speed: 1, start: T });
  T += closeD;

  const eD = 6.5;
  shots.push({ kind: 'end', start: T - eD + 0.5, dur: eD });
  say('c01', T - eD + 0.5, 'SubC');
  bell(T - eD + 0.4, 0.65);
  ev(T - eD + 0.5, T, 'Card',
    `{\\fad(600,0)\\fnCinzel SemiBold\\fs120\\c${GOLD}}Omubala Studio\\N`
    + `{\\fs20} \\N{\\fnIM Fell English\\fs54\\c${BONE}}The name means music. The instruments are waiting.\\N`
    + `{\\fs20} \\N{\\fnCinzel SemiBold\\fs42\\c${VIOLET}}Play your heritage.`
  );
  ev(T - eD + 1.5, T, 'Foot',
    `{\\fad(400,0)}{\\c${GOLD}}Play now:{\\c${BONE}} omubala-studio.pages.dev`
    + `     {\\c${GOLD}}Code (MIT):{\\c${BONE}} github.com/drkNsubuga/omubala-studio\\N`
    + `{\\fs22\\c&H8C8C8C&}Built with Kiro for Kiroween 2026  ·`
    + ` Voice: ElevenLabs (elevenlabs.io)  ·  Dancer models: Quaternius (CC0)  ·  Music: CC0 / CC-BY 4.0`
  );
}

music.push({ file: 'music/warm_close.mp3', at: act3, dur: T - act3, vol: 0.52, fadeIn: 0.8, fadeOut: 2.0 });

const TOTAL = T;
console.log(`Total duration: ${TOTAL.toFixed(2)} s (limit 180 s)`);
if (TOTAL > 178) console.warn('WARNING: trailer exceeds 2:58 — trim scenes');

// ── Write ASS subtitles ─────────────────────────────────────────────────────
const ASS_HEADER = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: PanelP,Cinzel SemiBold,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,3,7,900,110,290,1
Style: PanelD,Cinzel SemiBold,54,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,3,7,1300,60,300,1
Style: Lower,Cinzel SemiBold,54,&H00FFFFFF,&H00FFFFFF,&H00000000,&HB4000000,0,0,0,0,100,100,0,0,1,0,4,1,120,600,190,1
Style: Card,Cinzel SemiBold,80,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,4,5,140,140,0,1
Style: Top,Cinzel SemiBold,30,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,3,8,100,100,70,1
Style: Foot,Segoe UI,28,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,2,2,90,90,80,1
Style: SubP,Segoe UI Semibold,38,&H00FFFFFF,&H00FFFFFF,&H00101010,&HA0000000,0,0,0,0,100,100,0,0,3,10,0,1,900,110,96,1
Style: SubD,Segoe UI Semibold,36,&H00FFFFFF,&H00FFFFFF,&H00101010,&HA0000000,0,0,0,0,100,100,0,0,3,10,0,1,1300,60,96,1
Style: SubC,Segoe UI Semibold,40,&H00FFFFFF,&H00FFFFFF,&H00101010,&HA0000000,0,0,0,0,100,100,0,0,3,10,0,2,300,300,86,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
writeFileSync(join(B, 'titles.ass'), ASS_HEADER + ass.join('\n') + '\n');
console.log('ASS written:', join(B, 'titles.ass'));

// ── Render video segments ───────────────────────────────────────────────────
const BG_FILTER = 'scale=1920:-2,crop=1920:1080:0:(ih-1080)/2,gblur=sigma=28,eq=brightness=-0.25:saturation=0.65';
const enc = (n, out) => ['-frames:v', String(n), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-an', out];

const PHONE_MASK = join(HERE, 'assets', 'phone_mask.png');
const VIGNETTE   = join(HERE, 'assets', 'vignette.png');
const DESK_FRAME = join(HERE, 'assets', 'desktop_frame.png');

shots.forEach((sh, i) => {
  const out = join(B, `s${String(i).padStart(2,'0')}.mp4`);
  sh.file = out;
  const n = Math.round(sh.dur * FPS);

  if (sh.kind === 'clip') {
    const src = ['-ss', String(sh.from), '-t', String(sh.dur * sh.speed + 0.5), '-i', join(HERE, 'clips', `${sh.clip}.mp4`)];
    const sp  = `setpts=(PTS-STARTPTS)/${sh.speed},fps=${FPS},tpad=stop_mode=clone:stop_duration=20`;
    const fFile = join(B, 'f.txt');
    let f, inputs;

    if (sh.layout === 'full') {
      f = `[0:v]${sp},scale=1920:1080,eq=contrast=1.06:saturation=1.1[a];[a][1:v]overlay=0:0,format=yuv420p[v]`;
      inputs = [...src, '-i', join(HERE, 'assets', 'letterbox_lower.png')];
    } else if (sh.layout === 'desktop') {
      // Desktop: 1152×648 inset at (96, 170) on blurred background
      f = `[0:v]${sp},split=2[a][b];[a]${BG_FILTER}[bg];[b]scale=1152:648[fg];[bg][fg]overlay=96:170[c1];[c1][1:v]overlay=0:0[c2];[c2][2:v]overlay=0:0,format=yuv420p[v]`;
      inputs = [...src, '-i', DESK_FRAME, '-i', VIGNETTE];
    } else {
      // Phone portrait: 414×896 inset at (350, 92) with mask
      f = `[0:v]${sp},split=2[a][b];[a]${BG_FILTER}[bg];[b]scale=414:896,format=rgba[fg0];[2:v]format=gray,scale=414:896[m];[fg0][m]alphamerge[fg];[bg][fg]overlay=350:92[c1];[c1][1:v]overlay=0:0[c2];[c2][3:v]overlay=0:0,format=yuv420p[v]`;
      inputs = [...src, '-i', PHONE_MASK, '-i', join(HERE, 'assets', 'phone_frame.png'), '-i', VIGNETTE];
    }

    writeFileSync(fFile, f);
    ff([...inputs, '-/filter_complex', fFile, '-map', '[v]', ...enc(n, out)]);

  } else if (sh.kind === 'card') {
    const fFile = join(B, 'f.txt');
    const f = `[0:v]setpts=(PTS-STARTPTS)/${sh.bgSpeed},fps=${FPS},${BG_FILTER},eq=brightness=-0.1[bg];[bg][1:v]overlay=0:0,format=yuv420p[v]`;
    writeFileSync(fFile, f);
    ff(['-ss', String(sh.bgFrom), '-t', String(sh.dur * sh.bgSpeed + 0.5), '-i', join(HERE, 'clips', `${sh.bg}.mp4`), '-i', VIGNETTE, '-/filter_complex', fFile, '-map', '[v]', ...enc(n, out)]);

  } else if (sh.kind === 'kiro') {
    const fFile = join(B, 'f.txt');
    const f = `color=c=0x07080c:s=${W}x${H}:r=${FPS}[base];[1:v]format=rgba[p];[base][p]overlay=80:160[a];[a][2:v]overlay=0:0,format=yuv420p[v]`;
    writeFileSync(fFile, f);
    ff(['-f', 'lavfi', '-i', `nullsrc=s=16x16:d=${sh.dur}`, '-loop', '1', '-i', join(HERE, 'assets', sh.img), '-loop', '1', '-i', VIGNETTE, '-/filter_complex', fFile, '-map', '[v]', ...enc(n, out)]);

  } else if (sh.kind === 'black') {
    ff(['-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:r=${FPS}:d=${sh.dur}`, ...enc(n, out)]);

  } else {
    // title / end: slow background from hook clip
    const fFile = join(B, 'f.txt');
    const f = `[0:v]setpts=(PTS-STARTPTS)/0.35,fps=${FPS},${BG_FILTER},eq=brightness=-0.22[bg];[bg][1:v]overlay=0:0,format=yuv420p[v]`;
    writeFileSync(fFile, f);
    ff(['-ss', '1', '-t', String(sh.dur * 0.35 + 0.5), '-i', join(HERE, 'clips', 'stage_full.mp4'), '-loop', '1', '-i', VIGNETTE, '-/filter_complex', fFile, '-map', '[v]', ...enc(n, out)]);
  }

  console.log(`Segment ${i}: ${sh.kind} ${sh.layout ?? ''} ${sh.clip ?? sh.img ?? ''} ${sh.dur.toFixed(2)}s`);
});

writeFileSync(join(B, 'concat.txt'), shots.map(s => `file '${s.file}'`).join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', join(B, 'concat.txt'), '-c', 'copy', join(B, 'video.mp4')]);

// ── Audio mix ───────────────────────────────────────────────────────────────
const ins = [];
let nIn = 0, fc = '';

const addAudio = (file, at, vol, opts = {}) => {
  const i = nIn++;
  ins.push(
    ...(opts.loop ? ['-stream_loop', '-1'] : []),
    ...(opts.ss   ? ['-ss', opts.ss.toFixed(3)] : []),
    '-i', file
  );
  const trim = opts.dur
    ? `atrim=0:${opts.dur.toFixed(3)},afade=t=in:d=${opts.fadeIn ?? 0.15},afade=t=out:st=${Math.max(0, opts.dur - (opts.fadeOut ?? 0.25)).toFixed(3)}:d=${opts.fadeOut ?? 0.25},`
    : '';
  fc += `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,${trim}volume=${vol},adelay=${Math.round(at * 1000)}:all=1[g${i}];`;
  return `[g${i}]`;
};

// Music
const musStreams = music.map(m => addAudio(join(HERE, m.file), m.at, m.vol, {
  dur: m.dur, fadeIn: m.fadeIn, fadeOut: m.fadeOut,
}));

// SFX
const sfxStreams = fxList.map(x => addAudio(join(HERE, x.file), x.at, x.vol));

// VO
const voStreams = voAt.map(v => addAudio(join(HERE, 'vo', `${v.id}.mp3`), v.at, 1.1));

// Mix: music + sfx ducked under VO
fc += `${musStreams.join('')}amix=inputs=${musStreams.length}:normalize=0:dropout_transition=0[bed];`;
fc += `${voStreams.join('')}amix=inputs=${voStreams.length}:normalize=0:dropout_transition=0,apad,atrim=0:${TOTAL.toFixed(3)},asplit=2[vo][key];`;
fc += `[bed][key]sidechaincompress=threshold=0.03:ratio=8:attack=15:release=300[duck];`;
fc += `${sfxStreams.join('')}amix=inputs=${sfxStreams.length}:normalize=0:dropout_transition=0,apad,atrim=0:${TOTAL.toFixed(3)}[hits];`;
fc += `[duck][hits][vo]amix=inputs=3:normalize=0,alimiter=limit=0.92,atrim=0:${TOTAL.toFixed(3)}[aout]`;

writeFileSync(join(B, 'a.txt'), fc);
ff([...ins, '-/filter_complex', join(B, 'a.txt'), '-map', '[aout]', '-ar', '48000', '-c:a', 'pcm_s16le', join(B, 'audio.wav')]);
ff(['-i', join(B, 'audio.wav'), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', join(B, 'audio.m4a')]);

// ── Final render ─────────────────────────────────────────────────────────────
const OUTPUT = join(HERE, '..', 'dist-media', 'OmubalaStudio_trailer.mp4');
ff([
  '-i', join(B, 'video.mp4'),
  '-i', join(B, 'audio.m4a'),
  '-vf', `subtitles=${join(B, 'titles.ass')}:fontsdir=${join(HERE, 'fonts')}`,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
  '-pix_fmt', 'yuv420p',
  '-c:a', 'copy',
  '-shortest',
  '-movflags', '+faststart',
  OUTPUT,
]);

console.log(`\nDone! ${OUTPUT}`);
console.log(`Duration: ${dur(OUTPUT).toFixed(2)} s`);
