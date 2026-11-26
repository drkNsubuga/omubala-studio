import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { SOUNDBOARD_HALF_X, SOUNDBOARD_Y, neckAt, stringSpec } from './adungu-spec';

// Feature: omuziki-studio, Property 58: Adungu string specs are thin, attached peg to holder, and in order
// **Validates: Requirements 21.1, 21.2, 21.4**
describe('Property 58: Adungu string specs', () => {
  const nArb = fc.integer({ min: 1, max: 24 });
  const scaleArb = fc.double({ min: 0.3, max: 3, noNaN: true });

  it('is thin, attached peg to holder, with positive length', () => {
    fc.assert(
      fc.property(nArb, fc.nat(), scaleArb, (n, k, s) => {
        const i = k % n;
        const sp = stringSpec(i, n, s);
        expect(sp.radius * s).toBeGreaterThanOrEqual(0.004 - 1e-12);
        expect(sp.radius * s).toBeLessThanOrEqual(0.006 + 1e-12);
        expect(sp.pegT).toBeGreaterThanOrEqual(0);
        expect(sp.pegT).toBeLessThanOrEqual(1);
        expect(sp.peg).toEqual(neckAt(sp.pegT));
        expect(sp.holder.y).toBe(SOUNDBOARD_Y);
        expect(Math.abs(sp.holder.x)).toBeLessThanOrEqual(SOUNDBOARD_HALF_X);
        expect(sp.length).toBeGreaterThan(0);
        expect(sp.length).toBeCloseTo(Math.hypot(sp.holder.x - sp.peg.x, sp.holder.y - sp.peg.y), 9);
      }),
      { numRuns: 100 },
    );
  });

  it('keeps Tuning_Data order along the neck (pegT decreases with i)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 24 }), scaleArb, (n, s) => {
        for (let i = 0; i + 1 < n; i++) {
          expect(stringSpec(i, n, s).pegT).toBeGreaterThan(stringSpec(i + 1, n, s).pegT);
        }
      }),
      { numRuns: 100 },
    );
  });
});
