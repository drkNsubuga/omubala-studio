import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { snapRotation } from './arrange';

const mod360 = (v: number) => ((v % 360) + 360) % 360;
/** Smallest absolute difference between two angles modulo 360. */
const angDiff = (a: number, b: number) => {
  const d = mod360(a - b);
  return Math.min(d, 360 - d);
};

// Feature: omuziki-studio, Property 52: snapRotation returns multiples of the step
describe('Property 52', () => {
  it('lies in (-180, 180], is a step multiple mod 360, within step/2, idempotent', () => {
    // **Validates: Requirements 22.6, 22.7**
    fc.assert(
      fc.property(
        fc.double({ min: -1e4, max: 1e4, noNaN: true }),
        fc.constantFrom(5, 15, 45, 90),
        (deg, step) => {
          const s = snapRotation(deg, step);
          expect(s).toBeGreaterThan(-180);
          expect(s).toBeLessThanOrEqual(180);
          const k = mod360(s) / step;
          expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-9);
          expect(angDiff(s, deg)).toBeLessThanOrEqual(step / 2 + 1e-9);
          expect(snapRotation(s, step)).toBe(s);
        },
      ),
      { numRuns: 100 },
    );
  });
});
