import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { fitCameraToPoints, projectToNdc, type V3 } from './frame';

// Feature: stage-fit-all-devices, Property 61: fitCameraToPoints contains every point
describe('Property 61', () => {
  it('fitCameraToPoints contains every point', () => {
    // **Validates: Requirements 2.1, 2.2**
    const c = fc.double({ min: -20, max: 20, noNaN: true, noDefaultInfinity: true });
    const pt = fc.tuple(c, c, c) as fc.Arbitrary<V3>;
    fc.assert(
      fc.property(
        fc.array(pt, { minLength: 1, maxLength: 40 }),
        fc.double({ min: 0.4, max: 3, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 5, max: 60, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 30, max: 70, noNaN: true, noDefaultInfinity: true }),
        (pts, aspect, pitch, fov) => {
          const frame = fitCameraToPoints(pts, aspect, fov, pitch);
          for (const p of pts) {
            const [x, y, depth] = projectToNdc(frame, aspect, fov, p, pitch);
            expect(Math.abs(x)).toBeLessThanOrEqual(1 + 1e-9);
            expect(Math.abs(y)).toBeLessThanOrEqual(1 + 1e-9);
            expect(depth).toBeGreaterThan(0);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});
