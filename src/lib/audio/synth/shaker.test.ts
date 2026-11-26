import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { shakePlan, PUSH_GRAINS, RETURN_GRAINS, PUSH_SEC, GAP_SEC, RETURN_SEC } from './shaker';

describe('Feature: omuziki-studio, Property 83: a shake is a heavy push then a lighter return, in order and in range', () => {
  /** **Validates: ensaasi shake envelope** */
  it('holds for any seed', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const p = shakePlan(seed);
        expect(p).toHaveLength(PUSH_GRAINS + RETURN_GRAINS);
        for (let i = 1; i < p.length; i++) expect(p[i].t).toBeGreaterThanOrEqual(p[i - 1].t);
        for (const g of p) {
          expect(g.t).toBeGreaterThanOrEqual(0);
          expect(g.t).toBeLessThanOrEqual(PUSH_SEC + GAP_SEC + RETURN_SEC + 1e-9);
          expect(g.amp).toBeGreaterThan(0);
          expect(g.amp).toBeLessThanOrEqual(1);
          if (g.stroke === 'push') expect(g.t).toBeLessThanOrEqual(PUSH_SEC + 1e-9);
          else expect(g.t).toBeGreaterThanOrEqual(PUSH_SEC + GAP_SEC - 1e-9);
        }
        const mean = (s: 'push' | 'return') => {
          const xs = p.filter((g) => g.stroke === s).map((g) => g.amp);
          return xs.reduce((a, b) => a + b, 0) / xs.length;
        };
        expect(mean('push')).toBeGreaterThan(mean('return'));
        // Seeds are not on a grid: strike times are not evenly spaced.
        const gaps = new Set(p.slice(1).map((g, i) => (g.t - p[i].t).toFixed(5)));
        expect(gaps.size).toBeGreaterThan(10);
      }),
      { numRuns: 100 },
    );
  });
  it('is repeatable for a seed and varies between seeds', () => {
    expect(shakePlan(5)).toEqual(shakePlan(5));
    expect(shakePlan(5)).not.toEqual(shakePlan(6));
    expect(shakePlan(Number.NaN)).toHaveLength(PUSH_GRAINS + RETURN_GRAINS);
  });
});
