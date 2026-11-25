import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { classifyHit, PERFECT_MS, GOOD_MS, type HitGrade } from './lesson-engine';

const rank: Record<HitGrade, number> = { perfect: 2, good: 1, miss: 0 };

// Feature: omuziki-studio, Property 13: Hit classification is a monotonic function of timing error
describe('Property 13: Hit classification is a monotonic function of timing error', () => {
  it('never grades a smaller error worse than a larger one', () => {
    /** **Validates: Requirements 4.4** */
    const delta = fc.double({ min: -1000, max: 1000, noNaN: true });
    fc.assert(
      fc.property(delta, delta, (a, b) => {
        const [small, large] = Math.abs(a) <= Math.abs(b) ? [a, b] : [b, a];
        expect(rank[classifyHit(small)]).toBeGreaterThanOrEqual(rank[classifyHit(large)]);
      }),
      { numRuns: 100 },
    );
  });

  it('matches the PERFECT_MS / GOOD_MS boundaries exactly', () => {
    fc.assert(
      fc.property(fc.double({ min: -1000, max: 1000, noNaN: true }), (d) => {
        const abs = Math.abs(d);
        const g = classifyHit(d);
        expect(g === 'perfect').toBe(abs <= PERFECT_MS);
        expect(g === 'good').toBe(abs > PERFECT_MS && abs <= GOOD_MS);
        expect(g === 'miss').toBe(abs > GOOD_MS);
      }),
      { numRuns: 100 },
    );
    expect(classifyHit(PERFECT_MS)).toBe('perfect');
    expect(classifyHit(-GOOD_MS)).toBe('good');
  });
});
