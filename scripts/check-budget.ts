// Build-time Budget check (Requirement 6.3). Run after `vite build`.
// Limits are read from .kiro/steering/tech.md (Performance Budget table).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export interface BundleSize {
  name: string;
  bytes: number;
}
export interface BudgetLimits {
  [bundleName: string]: number;
}
export type BudgetResult = { ok: true } | { ok: false; name: string; bytes: number; limit: number };

/** Fails on the first bundle whose size exceeds its limit; bundles without a limit are ignored. */
export function checkBudget(sizes: BundleSize[], limits: BudgetLimits): BudgetResult {
  for (const { name, bytes } of sizes) {
    const limit = limits[name];
    if (limit !== undefined && bytes > limit) return { ok: false, name, bytes, limit };
  }
  return { ok: true };
}

const KB = 1024;
const MB = 1024 * 1024;

/** Bundle names used as keys in sizes/limits. */
export const SHELL = 'shell-js-gzip';
export const STAGE = 'stage-3d-chunk-gzip';
export const PRECACHE = 'precache-total';
export const DANCER_ASSETS = 'dancer-assets';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Parse the Performance Budget table in tech.md. Throws if a row is missing. */
export function readLimits(techMd: string): BudgetLimits {
  const row = (label: RegExp, unit: 'KB' | 'MB'): number => {
    const line = techMd.split(/\r?\n/).find((l) => label.test(l));
    const m = line?.match(new RegExp(`≤\\s*(\\d+(?:\\.\\d+)?)\\s*${unit}`));
    if (!m) throw new Error(`tech.md: cannot find limit for ${label}`);
    return Number(m[1]) * (unit === 'KB' ? KB : MB);
  };
  return {
    [SHELL]: row(/Initial 2D shell JS/, 'KB'),
    [STAGE]: row(/3D Stage lazy chunk/, 'KB'),
    [PRECACHE]: row(/Total precached assets/, 'MB'),
    [DANCER_ASSETS]: row(/Dancer assets/, 'MB'),
  };
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Service-worker helper scripts (registerSW.js, sw.js, workbox-*.js), excluded from shell/stage sums. */
const SW_HELPER = /(^|\/)(registerSW|sw|workbox-[^/]*)\.js(\.map)?$/;

/**
 * Measure dist/. Shell = JS referenced by index.html (minus SW helpers); all other JS chunks
 * are summed (gzip) into a single STAGE entry.
 */
export function measureDist(dist: string): { sizes: BundleSize[]; files: Record<string, string> } {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const shellRefs = new Set(
    [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => resolve(dist, m[1]!.replace(/^[./]+/, '').replace(/^[^/]*\/(?=assets\/)/, ''))),
  );
  const gz = (p: string) => gzipSync(readFileSync(p)).length;
  const sizes: BundleSize[] = [];
  const files: Record<string, string> = {};
  const stageFiles: string[] = [];
  let shell = 0;
  let stage = 0;
  let precache = 0;
  let dancers = 0; // raw bytes of dist/models/*.glb
  for (const p of walk(dist)) {
    const rel = relative(dist, p).replace(/\\/g, '/');
    if (/^models\/[^/]+\.glb$/.test(rel)) dancers += statSync(p).size;
    if (/^(sw|workbox-[^/]*)\.js(\.map)?$/.test(rel)) continue; // generated SW files are not precached assets
    precache += statSync(p).size;
    if (!p.endsWith('.js')) continue;
    if (SW_HELPER.test(rel)) continue; // tiny service-worker helpers count toward precache only
    if (shellRefs.has(p)) {
      shell += gz(p);
    } else {
      stage += gz(p);
      stageFiles.push(rel);
    }
  }
  sizes.unshift({ name: SHELL, bytes: shell });
  if (stageFiles.length > 0) {
    sizes.push({ name: STAGE, bytes: stage });
    files[`${STAGE}:${stage}`] = stageFiles.join(', ');
  }
  sizes.push({ name: PRECACHE, bytes: precache });
  sizes.push({ name: DANCER_ASSETS, bytes: dancers });
  return { sizes, files };
}

function main(): void {
  const limits = readLimits(readFileSync(join(root, '.kiro/steering/tech.md'), 'utf8'));
  const { sizes, files } = measureDist(join(root, 'dist'));
  const fmt = (n: number) => `${(n / KB).toFixed(1)} KB`;
  for (const s of sizes) {
    const file = files[`${s.name}:${s.bytes}`];
    console.log(`${s.name}${file ? ` (${file})` : ''}: ${fmt(s.bytes)} / ${fmt(limits[s.name]!)}`);
  }
  const result = checkBudget(sizes, limits);
  if (!result.ok) {
    const file = files[`${result.name}:${result.bytes}`];
    console.error(
      `Budget exceeded: ${result.name}${file ? ` (${file})` : ''} is ${fmt(result.bytes)}, limit ${fmt(result.limit)}`,
    );
    process.exit(1);
  }
  console.log('Budget OK');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
