/**
 * Audits the compose_v2 timeline for VO/shot overlaps.
 * Prints: shot boundaries, VO placement, and any VO that runs past its shot.
 */
import { execFileSync }         from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname }        from 'node:path';
import { fileURLToPath }        from 'node:url';

const HERE  = dirname(fileURLToPath(import.meta.url));
const LINES = JSON.parse(readFileSync(join(HERE, 'lines.json'), 'utf8'));

const dur = f => Number(
  execFileSync('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0', f])
  .toString().trim()
);

// Measure every VO file
const VO = {};
for (const l of LINES) {
  const f = join(HERE, 'vo', `${l.id}.mp3`);
  VO[l.id] = existsSync(f) ? dur(f) : 4.0;
}

console.log('=== VO durations ===');
for (const [id, d] of Object.entries(VO)) console.log(`  ${id.padEnd(4)} ${d.toFixed(2)}s`);

// ── Reproduce the timeline from compose_v2 ───────────────────────────────────
let T = 0;
const shots = [];
const voLines = [];

// helper: matches compose_v2 logic exactly
const shot = (kind, label, d) => {
  shots.push({ kind, label, start: T, end: T + d, dur: d });
  T += d;
};
const say = (id, at) => {
  voLines.push({ id, at, end: at + VO[id], dur: VO[id] });
};
const MIN = (a, b) => Math.min(a, b);

// ACT 1
shot('black', 'black_open', 1.4);
shot('instr', 'drum_real (h01)', MIN(VO.h01+2.0, 11));  say('h01', shots[shots.length-1].start + 1.3);
shot('instr', 'drum_real (h02)', MIN(VO.h02+1.5, 10));  say('h02', shots[shots.length-1].start + 0.3);
shot('instr', 'xylo_real (h03)', MIN(VO.h03+1.5, 11));  say('h03', shots[shots.length-1].start + 0.3);
shot('instr', 'adungu_real (h04)', MIN(VO.h04+1.5, 10)); say('h04', shots[shots.length-1].start + 0.3);
shot('still', 'prob_card (h05)', Math.max(VO.h05+1.4, 9.0));  say('h05', shots[shots.length-1].start + 0.2);
shot('black', 'black_cut1', 0.4);

// ACT 2
shot('still', 'title (d01)', Math.max(VO.d01+1.5, 11.5));  say('d01', shots[shots.length-1].start + 0.5);
// no both_banner shot (removed)
shot('phone', 'drums_app (d02)', Math.min(VO.d02+1.2, 11));  say('d02', shots[shots.length-1].start + 0.25);
shot('desk',  'layer (d03)', MIN(VO.d03+1.1, 11));      say('d03', shots[shots.length-1].start + 0.25);
shot('desk',  'learn (d04)', MIN(VO.d04+1.1, 10));      say('d04', shots[shots.length-1].start + 0.25);
shot('phone', 'record (d05)', VO.d05+1.1);               say('d05', shots[shots.length-1].start + 0.25);
shot('desk',  'tbc (d06)', MIN(VO.d06+1.5, 12));        say('d06', shots[shots.length-1].start + 0.3);
shot('black', 'black_cut2', 0.35);

// ACT 3
shot('kiro', 'spec (k01)', MIN(VO.k01+0.9, 99));        say('k01', shots[shots.length-1].start + 0.2);
shot('kiro', 'hooks (k02)', MIN(VO.k02+0.9, 11.0));     say('k02', shots[shots.length-1].start + 0.2);
shot('kiro', 'tests (k03)', MIN(VO.k03+0.9, 99));       say('k03', shots[shots.length-1].start + 0.2);
shot('wide', 'close (c01)', VO.c01+2.0);                        say('c01', shots[shots.length-1].start + 0.5);

console.log('\n=== Shot → VO mapping ===');
console.log('Shot'.padEnd(32) + 'Start'.padStart(7) + 'End'.padStart(7) + '  |  VO'.padStart(6) + 'VOstart'.padStart(9) + 'VOend'.padStart(8) + '  Overflow?');
console.log('-'.repeat(80));

for (let i = 0; i < shots.length; i++) {
  const sh = shots[i];
  // find VO lines that START within this shot
  const mine = voLines.filter(v => v.at >= sh.start && v.at < sh.end);
  if (mine.length === 0) {
    console.log(`${sh.label.padEnd(32)}${sh.start.toFixed(2).padStart(7)}${sh.end.toFixed(2).padStart(7)}`);
    continue;
  }
  for (const v of mine) {
    const overflow = v.end > sh.end ? `  ⚠ OVERFLOWS by ${(v.end - sh.end).toFixed(2)}s` : '  ✓';
    console.log(
      `${sh.label.padEnd(32)}${sh.start.toFixed(2).padStart(7)}${sh.end.toFixed(2).padStart(7)}  |  ${v.id.padEnd(4)}${v.at.toFixed(2).padStart(9)}${v.end.toFixed(2).padStart(8)}${overflow}`
    );
  }
}

// Cross-shot VO overlaps
console.log('\n=== Cross-shot VO overlaps ===');
let found = false;
for (let i = 0; i < voLines.length - 1; i++) {
  const a = voLines[i], b = voLines[i+1];
  if (a.end > b.at) {
    console.log(`  ⚠ ${a.id} ends ${a.end.toFixed(2)}s but ${b.id} starts ${b.at.toFixed(2)}s — OVERLAP ${(a.end - b.at).toFixed(2)}s`);
    found = true;
  }
}
if (!found) console.log('  ✓ No cross-shot overlaps');

console.log(`\nTotal timeline: ${T.toFixed(2)}s`);
