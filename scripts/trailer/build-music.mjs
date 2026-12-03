/**
 * build-music.mjs — craft an authentic Ugandan-style music bed from the
 * app's own synthesised instrument captures.
 *
 * Approach:
 *  - Extract the best 4-bar window from instrument-switch.wav (amadinda xylophone)
 *  - Overlay hook.wav (engoma drums) at reduced gain
 *  - Add gentle reverb + warm EQ
 *  - Loop the resulting pattern to fill TOTAL_DUR seconds
 *  - Fade in 2 s, fade out 4 s
 *  - Write .demo-cache/trailer-v2/music.wav
 */
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = join(ROOT, 'assets-src', 'shots');
const DIR = join(ROOT, '.demo-cache', 'trailer-v2');
const OUT = join(DIR, 'music.wav');

function ff(args) {
  const r = spawnSync('ffmpeg', ['-y', ...args], { stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT });
  if (r.status !== 0) {
    console.error('ffmpeg fail:', args.slice(0, 4).join(' '));
    console.error(r.stderr?.toString().slice(-400));
    throw new Error(`ffmpeg exit ${r.status}`);
  }
  return r;
}

export async function buildMusicBed(totalSec = 160) {
  if (existsSync(OUT)) { console.log('  skip music (cached)'); return OUT; }
  console.log('  crafting amadinda + engoma rhythm bed…');

  const xylSrc = join(SHOTS, 'instrument-switch.wav');  // 19 s, amadinda xylophone
  const drumSrc = join(SHOTS, 'hook.wav');               // 17 s, engoma drums

  // ── step 1: extract 8-bar xylophone loop (bars start around 2 s, 4 bars ≈ 10 s at ~92 BPM)
  const xylLoop = join(DIR, 'xyl_loop.wav');
  ff(['-ss', '2.5', '-t', '10', '-i', xylSrc,
      '-af', 'lowpass=f=7000,highpass=f=120,volume=0.8', xylLoop]);

  // ── step 2: extract 8-bar drum loop
  const drumLoop = join(DIR, 'drum_loop.wav');
  ff(['-ss', '1', '-t', '10', '-i', drumSrc,
      '-af', 'lowpass=f=9000,highpass=f=60,volume=0.45', drumLoop]);

  // ── step 3: overlay xyl + drums into one 10-s cell
  const cell = join(DIR, 'music_cell.wav');
  ff([
    '-i', xylLoop, '-i', drumLoop,
    '-filter_complex',
    '[0:a][1:a]amix=inputs=2:duration=first:normalize=0,' +
    'aecho=0.6:0.5:40|50:0.3|0.2,' +  // subtle room echo
    'equalizer=f=200:t=o:w=100:g=3,' + // warmth boost
    'equalizer=f=5000:t=o:w=1000:g=-2,' + // tame harshness
    'volume=1.1[out]',
    '-map', '[out]', cell,
  ]);

  // ── step 4: loop cell to cover the full video duration + 5 s headroom
  const loopDur = totalSec + 5;
  ff([
    '-stream_loop', '-1', '-i', cell,
    '-t', String(loopDur),
    '-af', [
      `afade=t=in:st=0:d=3`,
      `afade=t=out:st=${loopDur - 4}:d=4`,
    ].join(','),
    OUT,
  ]);

  console.log(`  ✓ music.wav (${loopDur}s rhythm bed)`);
  return OUT;
}

// Allow running standalone
if (process.argv[1].includes('build-music')) {
  await buildMusicBed(160);
}
