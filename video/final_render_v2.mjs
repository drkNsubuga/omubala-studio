/**
 * Final subtitle burn for OmubalaStudio_v2.
 * Runs after compose_v2.mjs has built build_v2/video.mp4 + build_v2/audio.m4a.
 * Uses faster preset to reduce memory pressure.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE   = dirname(fileURLToPath(import.meta.url));
const B      = join(HERE, 'build_v2');
const OUTPUT = join(HERE, '..', 'dist-media', 'OmubalaStudio_v2.mp4');

const videoIn = join(B, 'video.mp4');
const audioIn = join(B, 'audio.m4a');
const assIn   = join(B, 'titles.ass');
const fontDir = join(HERE, 'fonts');

for (const f of [videoIn, audioIn, assIn]) {
  if (!existsSync(f)) { console.error('Missing:', f); process.exit(1); }
}

// Windows path escaping for libass
const esc = p => p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');

console.log('Burning subtitles (v2)...');
execFileSync('ffmpeg', [
  '-y', '-v', 'warning',
  '-i', videoIn,
  '-i', audioIn,
  '-vf', `ass='${esc(assIn)}':fontsdir='${esc(fontDir)}'`,
  '-c:v', 'libx264',
  '-preset', 'fast',   // faster = less RAM than medium/slow
  '-crf', '18',
  '-pix_fmt', 'yuv420p',
  '-c:a', 'copy',
  '-shortest',
  '-movflags', '+faststart',
  OUTPUT,
], { stdio: 'inherit' });

const sz = statSync(OUTPUT).size;
const d  = Number(execFileSync('ffprobe', [
  '-v','error','-show_entries','format=duration','-of','csv=p=0', OUTPUT
]).toString().trim());

console.log(`\n✓ OmubalaStudio_v2.mp4`);
console.log(`  ${(sz/1e6).toFixed(1)} MB · ${d.toFixed(1)}s · ${(d/60).toFixed(2)} min`);
console.log('  Upload to YouTube (public) then update Devpost submission video URL.');
