import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { fitCameraToPoints, type V3 } from './frame';

// Feature: stage-fit-all-devices, Property 62: fitCameraToPoints is deterministic
describe('Property 62', () => {
  it('equal arguments give deep-equal frames', () => {
    // **Validates: Requirements 2.3**
    const c = fc.double({ min: -20, max: 20, noNaN: true, noDefaultInfinity: true });
    const pt = fc.tuple(c, c, c) as fc.Arbitrary<V3>;
    fc.assert(
      fc.property(
        fc.array(pt, { minLength: 0, maxLength: 40 }),
        fc.double({ min: 0.4, max: 3, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 5, max: 60, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 30, max: 70, noNaN: true, noDefaultInfinity: true }),
        (pts, aspect, pitch, fov) => {
          const a = fitCameraToPoints(pts, aspect, fov, pitch);
          const b = fitCameraToPoints(pts.map((q) => [...q] as unknown as V3), aspect, fov, pitch);
          expect(b).toEqual(a);
        },
      ),
      { numRuns: 200 },
    );
  });
});
