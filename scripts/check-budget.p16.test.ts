import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { checkBudget, measureDist, readLimits, STAGE, SHELL, DANCER_ASSETS } from './check-budget';
import { readFileSync } from 'node:fs';

describe('measureDist stage aggregation', () => {
  const noise = (n: number, seed: number) => {
    let x = seed;
    let s = '';
    for (let i = 0; i < n; i++) {
      x = (x * 1103515245 + 12345) & 0x7fffffff;
      s += String.fromCharCode(97 + (x % 26));
    }
    return s;
  };

  it('sums non-shell chunks into one STAGE entry and ignores registerSW.js and sw/workbox helpers', () => {
    const dist = mkdtempSync(join(tmpdir(), 'budget-'));
    try {
      mkdirSync(join(dist, 'assets'));
      const a = noise(3000, 1);
      const b = noise(5000, 2);
      writeFileSync(join(dist, 'index.html'), '<script type="module" src="/assets/index.js"></script>');
      writeFileSync(join(dist, 'assets', 'index.js'), noise(1000, 3));
      writeFileSync(join(dist, 'assets', 'stage-a.js'), a);
      writeFileSync(join(dist, 'assets', 'stage-b.js'), b);
      writeFileSync(join(dist, 'registerSW.js'), noise(2000, 4));
      writeFileSync(join(dist, 'sw.js'), noise(2000, 5));
      writeFileSync(join(dist, 'workbox-1a2b3c.js'), noise(2000, 6));
      const { sizes } = measureDist(dist);
      const stage = sizes.filter((s) => s.name === STAGE);
      expect(stage).toHaveLength(1);
      expect(stage[0]!.bytes).toBe(gzipSync(a).length + gzipSync(b).length);
      expect(sizes.find((s) => s.name === SHELL)!.bytes).toBe(gzipSync(noise(1000, 3)).length);
      // fails only when the sum exceeds the limit
      expect(checkBudget(sizes, { [STAGE]: stage[0]!.bytes }).ok).toBe(true);
      expect(checkBudget(sizes, { [STAGE]: stage[0]!.bytes - 1 }).ok).toBe(false);
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });
});

describe('dancer-assets row', () => {
  it('sums raw bytes of dist/models/*.glb and fails exactly when over the limit', () => {
    const dist = mkdtempSync(join(tmpdir(), 'budget-'));
    try {
      mkdirSync(join(dist, 'models'));
      writeFileSync(join(dist, 'index.html'), '<script type="module" src="/assets/index.js"></script>');
      mkdirSync(join(dist, 'assets'));
      writeFileSync(join(dist, 'assets', 'index.js'), 'x');
      writeFileSync(join(dist, 'models', 'a.glb'), Buffer.alloc(1000));
      writeFileSync(join(dist, 'models', 'b.glb'), Buffer.alloc(234));
      writeFileSync(join(dist, 'models', 'LICENSE.txt'), Buffer.alloc(500)); // not a .glb
      const { sizes } = measureDist(dist);
      expect(sizes.find((s) => s.name === DANCER_ASSETS)!.bytes).toBe(1234);
      expect(checkBudget(sizes, { [DANCER_ASSETS]: 1234 }).ok).toBe(true);
      const r = checkBudget(sizes, { [DANCER_ASSETS]: 1233 });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.name).toBe('dancer-assets');
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });
  it('readLimits reads the 3 MB dancer row from tech.md', () => {
    const limits = readLimits(readFileSync(join(__dirname, '..', '.kiro/steering/tech.md'), 'utf8'));
    expect(limits[DANCER_ASSETS]).toBe(3 * 1024 * 1024);
  });
});
// Feature: omuziki-studio, Property 16: Budget check fails exactly on an exceeded limit
describe('Property 16: budget check fails exactly on an exceeded limit', () => {
  const names = ['a', 'b', 'c', 'd'];
  const sizes = fc.array(
    fc.record({ name: fc.constantFrom(...names), bytes: fc.integer({ min: 0, max: 1000 }) }),
    { maxLength: 12 },
  );
  const limits = fc.record({
    a: fc.integer({ min: 0, max: 1000 }),
    b: fc.integer({ min: 0, max: 1000 }),
    c: fc.integer({ min: 0, max: 1000 }),
    d: fc.integer({ min: 0, max: 1000 }),
  });

  it('ok:false naming an exceeding bundle iff one exists', () => {
    // **Validates: Requirements 6.3**
    fc.assert(
      fc.property(sizes, limits, (s, l) => {
        const result = checkBudget(s, l);
        const exceeded = s.filter((x) => x.bytes > l[x.name as keyof typeof l]);
        if (exceeded.length === 0) {
          expect(result.ok).toBe(true);
        } else {
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(exceeded.some((x) => x.name === result.name && x.bytes === result.bytes)).toBe(true);
            expect(result.bytes).toBeGreaterThan(result.limit);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});
