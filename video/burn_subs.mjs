/**
 * Final step: burn ASS subtitles into the already-composited video + audio.
 * Run:  node burn_subs.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync }   from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const B    = join(HERE, 'build');

const videoIn = join(B, 'video.mp4');
const audioIn = join(B, 'audio.m4a');
const assIn   = join(B, 'titles.ass');
const fontDir = join(HERE, 'fonts');
const OUTPUT  = join(HERE, '..', 'dist-media', 'OmubalaStudio_trailer.mp4');

for (const f of [videoIn, audioIn, assIn]) {
  if (!existsSync(f)) { console.error('Missing:', f); process.exit(1); }
}

// Windows path escaping for libass: forward slashes, drive colon → \:
const esc = p => p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');

const assEsc  = esc(assIn);
const fontEsc = esc(fontDir);

console.log('Burning subtitles...');
console.log('  ASS :', assIn);
console.log('  Font:', fontDir);
console.log('  Out :', OUTPUT);

execFileSync('ffmpeg', [
  '-y', '-v', 'warning',
  '-i', videoIn,
  '-i', audioIn,
  '-vf', `ass='${assEsc}':fontsdir='${fontEsc}'`,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
  '-pix_fmt', 'yuv420p',
  '-c:a', 'copy',
  '-shortest',
  '-movflags', '+faststart',
  OUTPUT,
], { stdio: 'inherit' });

import { execFileSync as ef2 } from 'node:child_process';
const d = ef2('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0', OUTPUT]).toString().trim();
const sz = (await import('node:fs')).statSync(OUTPUT).size;
console.log(`\n✓ Done: ${OUTPUT}`);
console.log(`  ${(sz/1e6).toFixed(1)} MB · ${parseFloat(d).toFixed(1)}s · ${(parseFloat(d)/60).toFixed(1)} min`);
