/**
 * Omubala Studio — cinematic trailer compositor v2
 *
 * Movie-trailer pacing. Three acts:
 *   ACT 1 — The instruments (real context, dark ceremony, 45 s)
 *   ACT 2 — The app (demo beats, energy, 70 s)
 *   ACT 3 — Kiro + close (25 s)
 *
 * Sources:
 *   clips/            app screenshots + instrument context PNGs
 *   vo/*.mp3          Ugandan-accent narrator (ElevenLabs)
 *   music/*.mp3       ElevenLabs African drums
 *   assets/*.png      overlays, Kiro panels, vignette
 *   dist-media/app_sound_bed.mp3  synthesised app sound layer
 *
 * Run:  node compose_v2.mjs
 * Out:  ../../dist-media/OmubalaStudio_v2.mp4  (1920×1080, ≤3 min)
 */
import { execFileSync }                               from 'node:child_process';
import { existsSync, mkdirSync, readFileSync,
         writeFileSync }                              from 'node:fs';
import { join, dirname }                              from 'node:path';
import { fileURLToPath }                              from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const W = 1920, H = 1080, FPS = 30;
const B = join(HERE, 'build_v2');
mkdirSync(B, { recursive: true });
mkdirSync(join(HERE, '..', 'dist-media'), { recursive: true });

const ff = (...args) => {
  const flat = args.flat();
  try {
    execFileSync('ffmpeg', ['-y', '-v', 'error', ...flat], { stdio: 'inherit', cwd: HERE });
  } catch (e) {
    console.error('ffmpeg failed:', flat.slice(0, 10).join(' '));
    throw e;
  }
};
const dur = f => Number(
  execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0', f])
  .toString().trim()
);
const A  = p => join(HERE, 'assets', p);
const M  = p => join(HERE, 'music',  p);
const FN = p => join(HERE, 'fonts',  p);
const C  = p => join(HERE, 'clips',  p);
const V  = p => join(HERE, 'vo',     p);

// ── VO durations ──────────────────────────────────────────────────────────────
const LINES = JSON.parse(readFileSync(join(HERE, 'lines.json'), 'utf8'));
const VO = Object.fromEntries(
  LINES.map(l => {
    const f = V(`${l.id}.mp3`);
    return [l.id, existsSync(f) ? dur(f) : 4.0];
  })
);
const TEXT = Object.fromEntries(
  LINES.map(l => [l.id, l.text.replace(/\[[^\]]+\]\s*/g, '').replace(/<[^>]+>/g, '')])
);
console.log('VO durations:', Object.entries(VO).map(([k,v])=>`${k}=${v.toFixed(1)}`).join(' '));

// ── ASS subtitle helpers ──────────────────────────────────────────────────────
const ass = [];
const sec = s => {
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60);
  return `${h}:${String(m).padStart(2,'0')}:${(s%60).toFixed(2).padStart(5,'0')}`;
};
const ev = (a, b, style, text) =>
  ass.push(`Dialogue: 0,${sec(a)},${sec(b)},${style},,0,0,0,,${text}`);

// Colour palette
const GOLD   = '&H6FC2F0&';
const VIOLET = '&HFF9C9B&';
const BONE   = '&HD6E4E9&';
const EMBER  = '&H4A88E0&';
const TEAL   = '&HD2E38F&';
const CRIMSON= '&H2222BB&';
const DIM    = '&H888888&';

// Cinematic lower-third panel
function panel(a, b, layout, kicker, title, body, k=TEAL) {
  const big = layout==='full'?84 : layout==='desktop'?60 : 72;
  const st  = layout==='full'?'Lower' : layout==='desktop'?'PanelD' : 'PanelP';
  ev(a+0.08, b-0.06, st,
    `{\\fad(200,180)}{\\fnCinzel SemiBold\\fs24\\c${k}\\fsp8\\an7}${kicker}`+
    `\\N{\\fs${big}\\c${GOLD}\\fsp1\\blur1\\an7}${title}`+
    (body?`\\N{\\fs16} \\N{\\fnIM Fell English\\fs${layout==='desktop'?36:40}\\c${BONE}\\fsp0\\blur0\\an7}${body}`:'')
  );
}

// Word-synced subtitles
function subs(id, at, style) {
  const words = TEXT[id].split(' ');
  const d = VO[id];
  const chunks = []; let cur = [];
  for (const w of words) {
    cur.push(w);
    if (cur.join(' ').length > 36 || /[.!?:]$/.test(w) || /\.\.\.$/.test(w)) {
      chunks.push(cur.join(' ')); cur = [];
    }
  }
  if (cur.length) chunks.push(cur.join(' '));
  const total = chunks.reduce((a,c)=>a+c.length, 0);
  let t = at;
  for (const c of chunks) {
    const len = (c.length/total)*d;
    ev(t, t+len, style, `{\\fad(80,60)}${c}`);
    t += len;
  }
}

// ── shot/audio timeline ───────────────────────────────────────────────────────
const shots  = [];
const voAt   = [];
const fxList = [];
const music  = [];
let T = 0;

const shot = (kind, src, d, opts={}) => {
  shots.push({kind, src, dur:d, start:T, ...opts});
  T += d;
};
const say    = (id, at, style) => { voAt.push({id, at}); subs(id, at, style); return at+VO[id]; };
const hit    = (at, v=0.9) => fxList.push({file:A('sfx_hit.mp3'),    at, vol:v});
const whoosh = (at, v=0.5) => fxList.push({file:A('sfx_whoosh.mp3'), at, vol:v});
const bell   = (at, v=0.7) => fxList.push({file:A('sfx_bell.mp3'),   at, vol:v});
const riser  = (at, v=0.6) => fxList.push({file:A('sfx_riser.mp3'),  at, vol:v});

// ════════════════════════════════════════════════════════════════════════════
// ACT 1 — THE INSTRUMENTS  (dark ceremony → real context → the problem)
// ════════════════════════════════════════════════════════════════════════════
const act1 = T;

// 1a. Black screen — 1.4 s silence before anything. Drum hit lands.
shot('black', null, 1.4);
hit(T-0.1, 1.0);

// 1b. Cold open — real engoma/drum being played — 10 s
{
  const s=T, d=Math.min(VO.h01+2.0, 11);
  shot('instrument_card', C('instr_drum_real.jpg'), d, {zoom:'slow_in', dark:0.15, label:'engoma'});
  say('h01', s+1.3, 'SubC');
  ev(s+0.2, s+d, 'CardTop',
    `{\\fad(600,300)\\fnCinzel SemiBold\\fs32\\c${CRIMSON}\\fsp12}KIROWEEN 2026`
  );
}

// 1c. Engoma detail — real drum context — 9 s
hit(T, 0.75); riser(T+0.3, 0.5);
{
  const s=T, d=Math.min(VO.h02+1.5, 10);
  shot('instrument_card', C('instr_drum_real.jpg'), d, {zoom:'slow_right', dark:0.05});
  say('h02', s+0.3, 'SubC');
  ev(s+0.3, s+d, 'Lower',
    `{\\fad(300,200)\\fnCinzel SemiBold\\fs26\\c${TEAL}\\fsp8}THE ENGOMA`+
    `\\N{\\fnIM Fell English\\fs44\\c${GOLD}}Carved from a single log.`+
    `\\N{\\fnIM Fell English\\fs34\\c${BONE}}Modal synthesis · 6 decaying tones per hit`
  );
}

// 1d. Amadinda — real xylophone photo — 9 s
whoosh(T, 0.4); hit(T+0.1, 0.65);
{
  const s=T, d=Math.min(VO.h03+1.5, 11);
  shot('instrument_card', C('instr_xylophone_real.jpg'), d, {zoom:'slow_left', dark:0.05});
  say('h03', s+0.3, 'SubC');
  ev(s+0.3, s+d, 'Lower',
    `{\\fad(300,200)\\fnCinzel SemiBold\\fs26\\c${TEAL}\\fsp8}THE AMADINDA`+
    `\\N{\\fnIM Fell English\\fs44\\c${GOLD}}Twenty-two bars of iron wood.`+
    `\\N{\\fnIM Fell English\\fs34\\c${BONE}}Xylophone synthesis · decaying partials`
  );
}

// 1e. Adungu — real harp photo — haunting single note — 9 s
whoosh(T, 0.3); bell(T+0.5, 0.6);
{
  const s=T, d=Math.min(VO.h04+1.5, 10);
  shot('instrument_card', C('instr_adungu_real.jpg'), d, {zoom:'slow_in', dark:0.1});
  say('h04', s+0.3, 'SubC');
  ev(s+0.3, s+d, 'Lower',
    `{\\fad(300,200)\\fnCinzel SemiBold\\fs26\\c${VIOLET}\\fsp8}THE ADUNGU`+
    `\\N{\\fnIM Fell English\\fs44\\c${GOLD}}Nine strings on a bent branch.`+
    `\\N{\\fnIM Fell English\\fs34\\c${BONE}}Plucked string synthesis · damped at release`
  );
}

// 1f. Problem card — silence drop
hit(T, 1.0);
{
  const s=T, d=Math.max(VO.h05+1.4, 9.0);  // was capped at 8 — h05=8.0s needs 9.4s
  shot('still_desktop', C('desktop_lead.jpg'), d, {zoom:'slow_in', dark:0.45});
  say('h05', s+0.2, 'SubC');
  ev(s+0.2, s+d, 'Card',
    `{\\fad(300,250)\\fnCinzel SemiBold\\fs140\\c${EMBER}}50`+
    `\\N{\\fs44\\c${BONE}\\fsp4}STUDENTS. ONE PHONE. NO INSTRUMENT.`+
    `\\N{\\fnIM Fell English\\fs38\\c${DIM}}A school in Kampala.`
  );
}

music.push({file:M('drums_ceremony.mp3'), at:act1, dur:T-act1, vol:0.56, fadeIn:0.0, fadeOut:1.5});

// Hard cut black
shot('black', null, 0.4); hit(T-0.1, 1.0);

// ════════════════════════════════════════════════════════════════════════════
// ACT 2 — THE APP  (title slam → demo beats → TBC honesty)
// ════════════════════════════════════════════════════════════════════════════
const act2 = T;

// 2a. Title slam — d01=9.68s, so give it VO+1.5s minimum
{
  const s=T, d=Math.max(VO.d01+1.5, 11.5);
  shot('still_wide', C('wide_max.jpg'), d, {zoom:'slow_in', dark:0.55});
  riser(s, 0.7); hit(s+0.08, 1.0); bell(s+0.5, 0.8);
  ev(s+0.1, s+d, 'CardTop',
    `{\\fad(0,250)\\fnCinzel SemiBold\\fs28\\c${TEAL}\\fsp10}KIROWEEN 2026  ·  COSTUME CONTEST`
  );
  ev(s+0.1, s+d, 'Card',
    `{\\fad(500,200)\\fnCinzel SemiBold\\fs155\\c${GOLD}\\fsp4\\blur2\\shad4}OMUBALA`+
    `\\N{\\fs60\\c${VIOLET}\\fsp22\\blur0}STUDIO`
  );
  say('d01', s+0.5, 'SubC');
}

// 2b — remove separate both_banner shot; it was silent padding that caused d01 to bleed into it
// 2b. App drums — phone shot — d02
whoosh(T, 0.3); hit(T, 0.7);
{
  const s=T, d=Math.min(VO.d02+1.2, 11);
  shot('still_phone', C('phone_max.jpg'), d, {zoom:'slow_left'});
  panel(s, s+d, 'phone', 'THE ENGOMA — ON YOUR PHONE', 'Tap. The night answers.', 'Spirit dancers wake when the groove builds.');
  say('d02', s+0.25, 'SubP');
}

// 2c. App layer — desktop 3 instruments — d03
whoosh(T, 0.3); hit(T, 0.65);
{
  const s=T, d=Math.min(VO.d03+1.1, 11);
  shot('still_desktop', C('desktop_max.jpg'), d, {zoom:'slow_right'});
  panel(s, s+d, 'desktop', 'LAYER THE INSTRUMENTS', 'The night gets crowded.', 'Drums + amadinda + adungu. Up to three at once.');
  say('d03', s+0.25, 'SubD');
}

// 2d. Learn mode — d04
whoosh(T, 0.3);
{
  const s=T, d=Math.min(VO.d04+1.1, 10);
  shot('still_desktop', C('tablet_max.jpg'), d, {zoom:'slow_in'});
  panel(s, s+d, 'desktop', 'LEARN', 'Next note glows.', 'Slow. Patient. The lesson does not judge you.');
  say('d04', s+0.25, 'SubD');
}

// 2e. Record / loop — d05=11.12s, never cap below VO+1.1
whoosh(T, 0.3); hit(T, 0.55);
{
  const s=T, d=VO.d05+1.1;   // removed 10s cap — was causing overflow
  shot('still_phone', C('phone_lead.jpg'), d, {zoom:'in_slow'});
  panel(s, s+d, 'phone', 'RECORD', 'Build a loop.', 'Eight layers deep. Download it. Yours to keep.');
  say('d05', s+0.25, 'SubP');
}

// 2f. TBC honesty — quiet moment — d06
whoosh(T, 0.2);
{
  const s=T, d=Math.min(VO.d06+1.5, 12);
  shot('still_desktop', C('desktop_lead.jpg'), d, {zoom:'slow_right', dark:0.3});
  panel(s, s+d, 'full', 'HONEST BY DESIGN', 'Everything is TBC.', 'Names · tunings · lessons · garments. All marked. None claimed.');
  say('d06', s+0.3, 'SubC');
}

music.push({file:M('drums_energetic.mp3'), at:act2, dur:T-act2, vol:0.48, fadeIn:0.1, fadeOut:1.2});

shot('black', null, 0.35); hit(T-0.1, 0.8);

// ════════════════════════════════════════════════════════════════════════════
// ACT 3 — KIRO + CLOSE
// ════════════════════════════════════════════════════════════════════════════
const act3 = T;
hit(T, 0.6);

const KIRO = [
  ['k01', A('kiro_spec.png'),    'BUILT WITH KIRO',       'Spec First',         '5 iterations · requirements → design → tasks before any code.'],
  ['k02', A('kiro_hooks.png'),   'AGENT HOOKS',           '6 Hooks Every Save', 'Tests · accessibility · budget · cultural TBC reviewer.'],
  ['k03', A('kiro_tests.png'),   'PROPERTY TESTING',      '468 Tests · 90 PBT', '3 real bugs caught. 100 random inputs each.'],
];
const KIRO_CAP = {k02: 11.0};

for (const [id, src, kicker, title, body] of KIRO) {
  const s=T, d=Math.min(VO[id]+0.9, KIRO_CAP[id]??99);
  shot('kiro_panel', src, d, {});
  say(id, s+0.2, 'SubD');
  panel(s, s+d, 'desktop', kicker, title, body, VIOLET);
}

// Close — c01=11.84s, give it VO+2.0s for the final breath
{
  whoosh(T, 0.4); bell(T+0.5, 0.75);
  const s=T, d=VO.c01+2.0;   // was 8.5 — was 3.84s short
  shot('still_wide', C('wide_max.jpg'), d, {zoom:'slow_in', dark:0.2});
  say('c01', s+0.5, 'SubC');
  ev(s+0.5, s+d, 'Card',
    `{\\fad(700,0)\\fnCinzel SemiBold\\fs115\\c${GOLD}\\blur2}Omubala`+
    `\\N{\\fs20} \\N{\\fnIM Fell English\\fs54\\c${BONE}\\blur0}The name means music.`+
    `\\N{\\fnIM Fell English\\fs54\\c${BONE}}The instruments are waiting.`+
    `\\N{\\fs20} \\N{\\fnCinzel SemiBold\\fs42\\c${VIOLET}}Your phone already carries them.`
  );
  ev(s+1.8, s+d, 'Foot',
    `{\\fad(500,0)}{\\c${GOLD}}Play now:{\\c${BONE}} omubala-studio.pages.dev`+
    `     {\\c${GOLD}}Code (MIT):{\\c${BONE}} github.com/drkNsubuga/omubala-studio`+
    `\\N{\\fs22\\c${DIM}}Built with Kiro · Kiroween 2026 · Voice: ElevenLabs · Drums: ElevenLabs Sound Effects · Dancer models: Quaternius CC0`+
    `\\N{\\fs20\\c${DIM}}Photos: W. Haun CC BY-SA 4.0 · Douglaseru CC BY-SA 4.0 · Met Museum CC0 — all via Wikimedia Commons`
  );
}

music.push({file:M('drums_close.mp3'), at:act3, dur:T-act3, vol:0.50, fadeIn:0.8, fadeOut:3.0});

const TOTAL = T;
console.log(`\nTimeline total: ${TOTAL.toFixed(2)}s  (limit 180s)`);
if (TOTAL > 178) console.warn('⚠  Over 2:58 — trim shots');

// ── ASS file ──────────────────────────────────────────────────────────────────
const ASS_HEADER = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: PanelP,Cinzel SemiBold,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,3,7,80,80,290,1
Style: PanelD,Cinzel SemiBold,54,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,3,7,80,80,290,1
Style: Lower,Cinzel SemiBold,52,&H00FFFFFF,&H00FFFFFF,&H00000000,&HB4000000,0,0,0,0,100,100,0,0,1,0,4,1,80,500,170,1
Style: Card,Cinzel SemiBold,80,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,4,5,120,120,0,1
Style: CardTop,Cinzel SemiBold,32,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,3,8,80,80,60,1
Style: Foot,Segoe UI,27,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,0,2,2,80,80,70,1
Style: SubP,Segoe UI Semibold,36,&H00FFFFFF,&H00FFFFFF,&H00101010,&HA0000000,0,0,0,0,100,100,0,0,3,10,0,1,80,80,86,1
Style: SubD,Segoe UI Semibold,34,&H00FFFFFF,&H00FFFFFF,&H00101010,&HA0000000,0,0,0,0,100,100,0,0,3,10,0,1,80,80,86,1
Style: SubC,Segoe UI Semibold,38,&H00FFFFFF,&H00FFFFFF,&H00101010,&HA0000000,0,0,0,0,100,100,0,0,3,10,0,2,260,260,80,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
writeFileSync(join(B,'titles.ass'), ASS_HEADER + ass.join('\n') + '\n');

// ── Video segments ────────────────────────────────────────────────────────────
function zoompan(zoom, frames, dark=0) {
  const eq = dark>0 ? `,eq=brightness=-${dark.toFixed(2)}:saturation=0.88` : '';
  const ZP = {
    'in':         `zoompan=z='min(zoom+0.0014,1.40)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}`,
    'in_slow':    `zoompan=z='min(zoom+0.0007,1.22)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}`,
    'slow_in':    `zoompan=z='min(zoom+0.0009,1.25)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}`,
    'slow_left':  `zoompan=z='1.14':x='if(gte(x,iw*0.18),x-0.8,iw*0.3)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}`,
    'slow_right': `zoompan=z='1.14':x='if(lte(x,iw*0.68),x+0.8,iw*0.08)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}`,
    'still':      `zoompan=z='1.05':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${W}x${H}:fps=${FPS}`,
  };
  return (ZP[zoom] ?? ZP['still']) + eq;
}

const fFile = join(B,'f.txt');
const enc   = (n, out) => ['-frames:v',String(n),'-r',String(FPS),'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-an', out];

shots.forEach((sh, i) => {
  const out  = join(B, `s${String(i).padStart(3,'0')}.mp4`);
  sh.file = out;
  const n    = Math.round(sh.dur * FPS);
  const feed = n + 90; // zoompan lookahead buffer

  if (sh.kind === 'black') {
    ff('-f','lavfi','-i',`color=c=black:s=${W}x${H}:r=${FPS}:d=${sh.dur+0.1}`, ...enc(n,out));
    return;
  }

  if (sh.kind === 'kiro_panel') {
    // Dark panel: static image on near-black bg, slight vignette
    const f = `color=c=0x07080c:s=${W}x${H}:r=${FPS}[base];[1:v]format=rgba,scale=${W}:${H}[p];[base][p]overlay=0:0[a];[a][2:v]overlay=0:0,format=yuv420p[v]`;
    writeFileSync(fFile, f);
    ff('-f','lavfi','-i',`nullsrc=s=16x16:d=${sh.dur+0.5}`,
       '-loop','1','-i', sh.src,
       '-loop','1','-i', A('vignette.png'),
       '-/filter_complex', fFile, '-map','[v]', ...enc(n,out));
    return;
  }

  if (sh.kind === 'instrument_card') {
    // Real instrument context: full-frame with heavy dark overlay + zoompan
    const dark = sh.dark ?? 0.1;
    const zp   = zoompan(sh.zoom ?? 'slow_in', feed, dark);
    // Scale to fill 1920×1080, zoompan, vignette, strong vignette for atmosphere
    const f =
      `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},`+
      `${zp},trim=0:${sh.dur},setpts=PTS-STARTPTS[base];`+
      `[base][1:v]overlay=0:0,`+
      // extra atmospheric darkening: radial gradient overlay from centre
      `eq=brightness=-0.08:contrast=1.08:saturation=0.70,format=yuv420p[v]`;
    writeFileSync(fFile, f);
    ff('-loop','1','-t',String(sh.dur+3),'-i', sh.src,
       '-loop','1','-i', A('vignette.png'),
       '-/filter_complex', fFile, '-map','[v]', ...enc(n,out));
    return;
  }

  if (sh.kind === 'still_phone') {
    const zp = zoompan(sh.zoom ?? 'still', feed, sh.dark ?? 0);
    const f =
      `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},`+
      `gblur=sigma=26,eq=brightness=-0.30:saturation=0.60,`+
      `${zp}[bg];`+
      `[0:v]scale=390:844[ph];`+
      `[bg][ph]overlay=${Math.round((W-390)/2)}:${Math.round((H-844)/2)}[c1];`+
      `[c1][1:v]overlay=0:0,`+
      `trim=0:${sh.dur},setpts=PTS-STARTPTS,format=yuv420p[v]`;
    writeFileSync(fFile, f);
    ff('-loop','1','-t',String(sh.dur+3),'-i', sh.src,
       '-loop','1','-i', A('vignette.png'),
       '-/filter_complex', fFile, '-map','[v]', ...enc(n,out));
    return;
  }

  if (sh.kind === 'still_desktop') {
    const zp = zoompan(sh.zoom ?? 'still', feed, sh.dark ?? 0);
    const f =
      `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},`+
      `gblur=sigma=22,eq=brightness=-0.25:saturation=0.65,`+
      `${zp}[bg];`+
      `[0:v]scale=1200:675[desk];`+
      `[bg][desk]overlay=360:202[c1];`+
      `[c1][1:v]overlay=0:0,`+
      `trim=0:${sh.dur},setpts=PTS-STARTPTS,format=yuv420p[v]`;
    writeFileSync(fFile, f);
    ff('-loop','1','-t',String(sh.dur+3),'-i', sh.src,
       '-loop','1','-i', A('vignette.png'),
       '-/filter_complex', fFile, '-map','[v]', ...enc(n,out));
    return;
  }

  // still_wide / full
  const zp = zoompan(sh.zoom ?? 'still', feed, sh.dark ?? 0);
  const f =
    `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},`+
    `${zp},trim=0:${sh.dur},setpts=PTS-STARTPTS[base];`+
    `[base][1:v]overlay=0:0,format=yuv420p[v]`;
  writeFileSync(fFile, f);
  ff('-loop','1','-t',String(sh.dur+3),'-i', sh.src,
     '-loop','1','-i', A('vignette.png'),
     '-/filter_complex', fFile, '-map','[v]', ...enc(n,out));

  console.log(`  seg ${i}: ${sh.kind} ${sh.zoom??''} ${sh.dur.toFixed(2)}s`);
});

writeFileSync(join(B,'concat.txt'), shots.map(s=>`file '${s.file}'`).join('\n'));
ff('-f','concat','-safe','0','-i',join(B,'concat.txt'),'-c','copy',join(B,'video.mp4'));
console.log('Video concat done');

// ── Audio mix ──────────────────────────────────────────────────────────────────
let nIn=0, fc=''; const ins=[];
const addAudio = (file, at, vol, opts={}) => {
  const i = nIn++;
  ins.push(
    ...(opts.loop?['-stream_loop','-1']:[]),
    ...(opts.ss  ?['-ss',opts.ss.toFixed(3)]:[]),
    '-i', file
  );
  const trim = opts.dur
    ? `atrim=0:${opts.dur.toFixed(3)},`+
      `afade=t=in:d=${opts.fadeIn??0.15},`+
      `afade=t=out:st=${Math.max(0,opts.dur-(opts.fadeOut??0.25)).toFixed(3)}:d=${opts.fadeOut??0.25},`
    : '';
  fc += `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,${trim}volume=${vol},`+
        `adelay=${Math.round(at*1000)}:all=1[g${i}];`;
  return `[g${i}]`;
};

const musStreams = music.map(m => addAudio(m.file, m.at, m.vol, {dur:m.dur, fadeIn:m.fadeIn, fadeOut:m.fadeOut}));
const sfxStreams = fxList.map(x => addAudio(x.file, x.at, x.vol));
const voStreams  = voAt.map(v   => addAudio(V(`${v.id}.mp3`), v.at, 1.15));

fc += `${musStreams.join('')}amix=inputs=${musStreams.length}:normalize=0:dropout_transition=0[bed];`;
fc += `${voStreams.join('')}amix=inputs=${voStreams.length}:normalize=0:dropout_transition=0,`+
     `apad,atrim=0:${TOTAL.toFixed(3)},asplit=2[vo][key];`;
fc += `[bed][key]sidechaincompress=threshold=0.03:ratio=8:attack=12:release=280[duck];`;
fc += `${sfxStreams.join('')}amix=inputs=${sfxStreams.length}:normalize=0:dropout_transition=0,`+
     `apad,atrim=0:${TOTAL.toFixed(3)}[hits];`;
fc += `[duck][hits][vo]amix=inputs=3:normalize=0,alimiter=limit=0.92,atrim=0:${TOTAL.toFixed(3)}[aout]`;

writeFileSync(join(B,'a.txt'), fc);
ff(...ins, '-/filter_complex', join(B,'a.txt'), '-map','[aout]', '-ar','48000','-c:a','pcm_s16le', join(B,'audio.wav'));
ff('-i',join(B,'audio.wav'),'-af','loudnorm=I=-14:TP=-1.5:LRA=11','-ar','48000','-c:a','aac','-b:a','256k', join(B,'audio.m4a'));
console.log('Audio mix done');

// ── Final render + subtitle burn ──────────────────────────────────────────────
const OUTPUT = join(HERE,'..','dist-media','OmubalaStudio_v2.mp4');
const assEsc  = join(B,'titles.ass').replace(/\\/g,'/').replace(/^([A-Za-z]):/, '$1\\:');
const fontEsc = join(HERE,'fonts').replace(/\\/g,'/').replace(/^([A-Za-z]):/, '$1\\:');

ff('-f','concat','-safe','0','-i',join(B,'concat.txt'),
   '-i',join(B,'audio.m4a'),
   '-filter_complex',`[0:v]scale=${W}:${H},setsar=1,ass='${assEsc}':fontsdir='${fontEsc}'[vout]`,
   '-map','[vout]', '-map','1:a',
   '-c:v','libx264','-preset','medium','-crf','17',
   '-pix_fmt','yuv420p','-c:a','aac','-b:a','192k',
   '-shortest','-movflags','+faststart',
   OUTPUT);

const { statSync } = await import('node:fs');
const sz = statSync(OUTPUT).size;
const dFinal = dur(OUTPUT);
console.log(`\n✓ OmubalaStudio_v2.mp4`);
console.log(`  ${(sz/1e6).toFixed(1)} MB · ${dFinal.toFixed(1)}s · ${(dFinal/60).toFixed(2)} min`);
