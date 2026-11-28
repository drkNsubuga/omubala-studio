import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { fitCameraToBox, fitCameraToPoints, type Box, type V3 } from './frame';

// Feature: stage-fit-all-devices, Property 63: fitCameraToBox equals fitCameraToPoints of its corners
describe('Property 63', () => {
  it('fitCameraToBox deep-equals fitCameraToPoints of the 8 corners', () => {
    // **Validates: Requirements 2.4**
    const c = fc.double({ min: -20, max: 20, noNaN: true, noDefaultInfinity: true });
    const axis = fc.tuple(c, c).map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const);
    const boxArb = fc.tuple(axis, axis, axis).map(
      ([x, y, z]): Box => ({ min: [x[0], y[0], z[0]], max: [x[1], y[1], z[1]] }),
    );
    fc.assert(
      fc.property(
        boxArb,
        fc.double({ min: 0.4, max: 3, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 5, max: 60, noNaN: true, noDefaultInfinity: true }),
        fc.double({ min: 30, max: 70, noNaN: true, noDefaultInfinity: true }),
        (box, aspect, pitch, fov) => {
          const corners: V3[] = [];
          for (const x of [box.min[0], box.max[0]])
            for (const y of [box.min[1], box.max[1]])
              for (const z of [box.min[2], box.max[2]]) corners.push([x, y, z]);
          expect(fitCameraToBox(box, aspect, fov, pitch)).toEqual(fitCameraToPoints(corners, aspect, fov, pitch));
        },
      ),
      { numRuns: 200 },
    );
  });
});
