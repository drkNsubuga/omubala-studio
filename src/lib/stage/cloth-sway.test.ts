import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { springStep, applySway, SPRING_LIMIT, type SwayData } from './cloth-sway';

const mk = (n: number): SwayData => {
  const base = new Float32Array(n * 3);
  const w = new Float32Array(n);
  const ph = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    base[i * 3] = Math.cos(i) * 0.3;
    base[i * 3 + 1] = 1 - (i / n) * 0.3;
    base[i * 3 + 2] = Math.sin(i) * 0.3;
    w[i] = i % 3 === 0 ? 0 : (i % 3) / 2;
    ph[i] = (i % 7) / 7;
  }
  return { base, w, ph, len: 0.35, H: 1.6 };
};

describe('Feature: omuziki-studio, Property 84: the spring is stable and overshoots, and the swing stays bounded', () => {
  /** **Validates: natural swing of the waist attire** */
  it('the spring stays finite and bounded for any input', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ t: fc.double({ min: -5, max: 5, noNaN: true }), dt: fc.double({ min: -20, max: 500, noNaN: true }) }), { minLength: 1, maxLength: 80 }), (steps) => {
        let s = { x: 0, v: 0 };
        for (const st of steps) {
          s = springStep(s, st.t, st.dt);
          expect(Number.isFinite(s.x + s.v)).toBe(true);
          expect(Math.abs(s.x)).toBeLessThanOrEqual(SPRING_LIMIT + 1e-9);
        }
      }),
      { numRuns: 100 },
    );
  });
  it('a step target is overshot a little and then settles', () => {
    let s = { x: 0, v: 0 };
    let peak = 0;
    for (let i = 0; i < 200; i++) {
      s = springStep(s, 0.5, 16);
      peak = Math.max(peak, s.x);
    }
    expect(peak).toBeGreaterThan(0.5); // swings past the target
    expect(peak).toBeLessThan(0.8);
    expect(s.x).toBeCloseTo(0.5, 1); // and settles
  });
  it('vertices move by a bounded amount, the waist stays fixed and the flare only widens', () => {
    fc.assert(
      fc.property(
        fc.record({ x: fc.double({ min: -3, max: 3, noNaN: true }), z: fc.double({ min: -3, max: 3, noNaN: true }), flare: fc.double({ min: -1, max: 2, noNaN: true }), t: fc.double({ min: -50, max: 50, noNaN: true }), ripple: fc.double({ min: -1, max: 2, noNaN: true }) }),
        (s) => {
          const d = mk(60);
          const out = new Float32Array(d.base.length);
          applySway(out, d, s);
          for (let i = 0; i < 60; i++) {
            const dx = out[i * 3] - d.base[i * 3];
            const dy = out[i * 3 + 1] - d.base[i * 3 + 1];
            const dz = out[i * 3 + 2] - d.base[i * 3 + 2];
            expect(Number.isFinite(dx + dy + dz)).toBe(true);
            if (d.w[i] === 0) expect(Math.abs(dx) + Math.abs(dy) + Math.abs(dz)).toBe(0);
            // flare 1.3 at most widens by 0.75 * radius at the tip, plus the lateral swing limits.
            expect(Math.abs(dx)).toBeLessThanOrEqual(0.09 * d.H + 0.012 * d.H + 0.3 * 0.75 + 1e-6);
            expect(Math.abs(dz)).toBeLessThanOrEqual(0.08 * d.H + 0.3 * 0.75 + 1e-6);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
  it('a free tip moves farther than a vertex near the waist', () => {
    const d = mk(30);
    d.w = Float32Array.from({ length: 30 }, (_, i) => (i < 15 ? 0.3 : 1));
    const out = new Float32Array(d.base.length);
    applySway(out, d, { x: 0.8, z: 0, flare: 1, t: 0, ripple: 0 });
    const moved = (i: number) => Math.abs(out[i * 3] - d.base[i * 3]);
    const avg = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => moved(a + i)).reduce((s, v) => s + v, 0) / (b - a);
    expect(avg(15, 30)).toBeGreaterThan(avg(0, 15));
  });
});
