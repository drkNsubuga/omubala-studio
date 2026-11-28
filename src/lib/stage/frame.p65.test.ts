import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { dancerExtentPoints, HEAD_MARGIN, type V3 } from './frame';
import { DANCER_RADIUS, DEFAULT_CHARACTER_HEIGHT, WALK_RADIUS } from './stage-dims';

// Feature: stage-fit-all-devices, Property 65: Dancer_Extent matches the exported constants
describe('Property 65', () => {
  it('Dancer_Extent matches the exported constants', () => {
    // **Validates: Requirements 3.1, 3.2**
    const r = WALK_RADIUS + DANCER_RADIUS;
    const H = DEFAULT_CHARACTER_HEIGHT + HEAD_MARGIN;
    const c = fc.double({ min: -1e3, max: 1e3, noNaN: true, noDefaultInfinity: true });
    const home = fc.tuple(c, c, c) as fc.Arbitrary<V3>;
    fc.assert(
      fc.property(fc.array(home, { minLength: 1, maxLength: 6 }), (homes) => {
        const pts = dancerExtentPoints(homes);
        expect(pts).toHaveLength(homes.length * 8);
        homes.forEach((h, i) => {
          const group = pts.slice(i * 8, i * 8 + 8);
          let maxCheb = 0;
          for (const q of group) {
            const dx = Math.abs(q[0] - h[0]);
            const dz = Math.abs(q[2] - h[2]);
            expect(Math.max(dx, dz)).toBeLessThanOrEqual(r + 1e-9 * Math.max(1, Math.abs(h[0]), Math.abs(h[2])));
            maxCheb = Math.max(maxCheb, dx, dz);
            const dy = q[1] - h[1];
            expect(Math.min(Math.abs(dy), Math.abs(dy - H))).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(h[1])));
          }
          expect(maxCheb).toBeCloseTo(r, 6);
        });
      }),
      { numRuns: 200 },
    );
  });
});
