/**
 * Final render: re-encode the segment concat + audio → subtitle-burned trailer.
 * Bypasses the broken copy-concat by re-encoding from scratch with concat demuxer.
 * Run: node final_render.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const B    = join(HERE, 'build');
const OUTPUT = join(HERE, '..', 'dist-media', 'OmubalaStudio_trailer.mp4');

const esc  = p => p.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '$1\\:');
const assEsc  = esc(join(B, 'titles.ass'));
const fontEsc = esc(join(HERE, 'fonts'));

// Check all required files exist
const required = [join(B,'concat.txt'), join(B,'audio.m4a'), join(B,'titles.ass')];
for (const f of required) {
  if (!existsSync(f)) { console.error('Missing:', f); process.exit(1); }
}

// Count segments
const segs = readdirSync(B).filter(f => f.match(/^s\d{3}\.mp4$/)).length;
console.log(`Found ${segs} segments, audio and ASS subtitles.`);
console.log('Re-encoding final trailer (this takes ~3-4 min)...');

execFileSync('ffmpeg', [
  '-y', '-v', 'warning',
  '-f', 'concat', '-safe', '0', '-i', join(B, 'concat.txt'),  // video
  '-i', join(B, 'audio.m4a'),                                   // audio
  '-filter_complex',
    // scale each concat segment to exactly 1920×1080 to fix any size mismatches,
    // then burn ASS subtitles
    `[0:v]scale=1920:1080,setsar=1,ass='${assEsc}':fontsdir='${fontEsc}'[vout]`,
  '-map', '[vout]',
  '-map', '1:a',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
  '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k',
  '-shortest',
  '-movflags', '+faststart',
  OUTPUT,
], { stdio: 'inherit' });

const { statSync } = await import('node:fs');
const { execFileSync: ef } = await import('node:child_process');
const sz = statSync(OUTPUT).size;
const d  = ef('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',OUTPUT]).toString().trim();

console.log(`\n✓ Done: ${OUTPUT}`);
console.log(`  ${(sz/1e6).toFixed(1)} MB · ${parseFloat(d).toFixed(1)}s · ${(parseFloat(d)/60).toFixed(2)} min`);
console.log('\nNext: upload to YouTube (public) and update Devpost submission video URL.');
