// Validates data/tunings.json and data/lessons/*.json, and reports TBC items.
// Exit 1 on any invalid entry. Limits mirror .kiro/steering/tech.md.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const XYLOPHONE_MIN_KEYS = 8;
const XYLOPHONE_MAX_KEYS = 49;
const PITCHED = ['xylophone', 'adungu', 'akogo', 'enkwanzi', 'ensaasi', 'endingidi'];
const problems = [];
const tbc = [];

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    problems.push(`${file}: cannot read/parse (${e.message})`);
    return null;
  }
}

const tuningsFile = join('data', 'tunings.json');
if (existsSync(tuningsFile)) {
  const tunings = readJson(tuningsFile);
  const entries = tunings?.entries;
  if (tunings && !Array.isArray(entries)) problems.push(`${tuningsFile}: "entries" must be an array`);
  for (const e of Array.isArray(entries) ? entries : []) {
    const id = e?.instrumentId ?? '(missing instrumentId)';
    if (e?.status !== 'TBC' && e?.status !== 'verified') {
      problems.push(`${tuningsFile}: ${id} has missing/invalid status`);
    }
    if (e?.status === 'TBC') tbc.push(`${tuningsFile}: ${id}`);
    if (PITCHED.includes(id)) {
      const keys = Array.isArray(e.keys) ? e.keys : [];
      if (id === 'xylophone' && (keys.length < XYLOPHONE_MIN_KEYS || keys.length > XYLOPHONE_MAX_KEYS)) {
        problems.push(`${tuningsFile}: xylophone has ${keys.length} keys, must be ${XYLOPHONE_MIN_KEYS}..${XYLOPHONE_MAX_KEYS}`);
      } else if (keys.length < 1) {
        problems.push(`${tuningsFile}: ${id} needs at least one key`);
      }
      if (keys.some((k) => typeof k?.freqHz !== 'number' || !(k.freqHz > 0))) {
        problems.push(`${tuningsFile}: ${id} has a key with non-positive or missing freqHz`);
      }
    }
  }
} else {
  problems.push(`${tuningsFile}: file not found`);
}

const lessonsDir = join('data', 'lessons');
if (existsSync(lessonsDir)) {
  for (const f of readdirSync(lessonsDir).filter((n) => n.endsWith('.json'))) {
    const path = join(lessonsDir, f);
    const lesson = readJson(path);
    if (!lesson) continue;
    if (lesson.status !== 'TBC' && lesson.status !== 'verified') {
      problems.push(`${path}: missing/invalid status`);
    }
    if (lesson.status === 'TBC') tbc.push(path);
  }
}

console.log(`TBC items (${tbc.length}):`);
for (const t of tbc) console.log(`  - ${t}`);
if (problems.length) {
  console.error(`Data validation FAILED (${problems.length}):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log('Data validation passed.');
