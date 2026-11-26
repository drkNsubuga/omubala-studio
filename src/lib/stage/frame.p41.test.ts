import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { fitCameraToBox, projectToNdc, CAMERA_FOV_DEG, FRAME_FILL, type Box, type V3 } from './frame';

const ext = fc.double({ min: 0.1, max: 20, noNaN: true });
const org = fc.double({ min: -10, max: 10, noNaN: true });
export const boxArb: fc.Arbitrary<Box> = fc
  .tuple(org, org, org, ext, ext, ext)
  .map(([x, y, z, w, h, d]) => ({ min: [x, y, z] as V3, max: [x + w, y + h, z + d] as V3 }));

function corners(b: Box): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < 8; i++) {
    out.push([i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2]]);
  }
  return out;
}

// Feature: omuziki-studio, Property 41: Camera frame keeps the whole box inside the frustum at the required fill
describe('Property 41', () => {
  it('keeps all 8 corners inside the frustum and touches the limit', () => {
    // **Validates: Requirements 17.1**
    fc.assert(
      fc.property(boxArb, fc.double({ min: 0.3, max: 3, noNaN: true }), (box, aspect) => {
        const frame = fitCameraToBox(box, aspect);
        const eps = 1e-6;
        let maxX = 0;
        let maxY = 0;
        for (const c of corners(box)) {
          const [x, y] = projectToNdc(frame, aspect, CAMERA_FOV_DEG, c);
          expect(Math.abs(x)).toBeLessThanOrEqual(1 + eps);
          expect(Math.abs(y)).toBeLessThanOrEqual(1 + eps);
          maxX = Math.max(maxX, Math.abs(x));
          maxY = Math.max(maxY, Math.abs(y));
        }
        if (frame.limitedBy === 'width') expect(maxX).toBeGreaterThanOrEqual(FRAME_FILL - 1e-6);
        if (frame.limitedBy === 'height') expect(maxY).toBeGreaterThanOrEqual(FRAME_FILL - 1e-6);
      }),
      { numRuns: 100 },
    );
  });
});
