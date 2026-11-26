import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { applyTwist } from './arrange';

const mod360 = (v: number) => ((v % 360) + 360) % 360;
const angDiff = (a: number, b: number) => {
  const d = mod360(a - b);
  return Math.min(d, 360 - d);
};

// Feature: omuziki-studio, Property 53: applyTwist adds the angle modulo a full turn
describe('Property 53', () => {
  it('stays in (-180, 180], adds the delta mod 360, and inverts', () => {
    // **Validates: Requirements 22.6**
    fc.assert(
      fc.property(
        fc.double({ min: -180, max: 180, noNaN: true }).filter((r) => r !== -180),
        fc.double({ min: -1e4, max: 1e4, noNaN: true }),
        (r, a) => {
          const t = applyTwist(r, a);
          expect(t).toBeGreaterThan(-180);
          expect(t).toBeLessThanOrEqual(180);
          expect(angDiff(t, r + a)).toBeLessThan(1e-6);
          expect(angDiff(applyTwist(t, -a), r)).toBeLessThan(1e-6);
        },
      ),
      { numRuns: 100 },
    );
  });
});
