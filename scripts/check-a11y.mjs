// Heuristic a11y check for src/**/*.svelte: accessible names on interactive
// elements and prefers-reduced-motion handling. Exit 1 when issues are found.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.svelte') ? [p] : [];
  });
}

const issues = [];
for (const file of existsSync('src') ? walk('src') : []) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/<([a-z][\w-]*)\b([^>]*)>/g)) {
    const [, tag, attrs] = m;
    const interactive = /\bon(click|pointerdown|touchstart|keydown)\s*=/.test(attrs);
    if (tag !== 'button' && interactive && !/\baria-label(ledby)?\s*=/.test(attrs)) {
      issues.push(`${file}: <${tag}> has an interaction handler but no aria-label/aria-labelledby`);
    }
    if (tag === 'button' && /\/\s*$/.test(attrs) && !/\baria-label/.test(attrs)) {
      issues.push(`${file}: self-closed <button> without aria-label`);
    }
  }
  const animates = /@keyframes|\banimation\s*:|\btransition\s*:|\b(transition|animate|in|out):\w+/.test(src);
  if (animates && !/prefers-reduced-motion/.test(src)) {
    issues.push(`${file}: animation/transition without a prefers-reduced-motion handler`);
  }
}

if (issues.length) {
  console.error(`A11y check found ${issues.length} issue(s):`);
  for (const i of issues) console.error(`  - ${i}`);
  process.exit(1);
}
console.log('A11y check passed.');
