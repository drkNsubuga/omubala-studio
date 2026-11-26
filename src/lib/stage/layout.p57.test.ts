import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { layoutSlots, SIZE_FLOOR, BASE_FOOTPRINT } from './layout';
import { fitCameraToBox, projectToNdc, CAMERA_FOV_DEG, type Box, type V3 } from './frame';

// Table of design.md "Instrument size by aspect ratio".
const DESIGN_FLOOR = {
  portrait: { 2: 0.6, 3: 0.5 },
  landscape: { 2: 0.45, 3: 0.27 },
} as const;

interface Model {
  h: number;
  d: number;
}

function boxAt(x: number, z: number, m: Model): Box {
  const hw = BASE_FOOTPRINT / 2;
  return { min: [x - hw, 0, z - m.d / 2], max: [x + hw, m.h, z + m.d / 2] };
}

function union(boxes: Box[]): Box {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes) {
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], b.min[i]);
      max[i] = Math.max(max[i], b.max[i]);
    }
  }
  return { min, max };
}

function projectedWidth(box: Box, frame: ReturnType<typeof fitCameraToBox>, aspect: number): number {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < 8; i++) {
    const p: V3 = [i & 1 ? box.max[0] : box.min[0], i & 2 ? box.max[1] : box.min[1], i & 4 ? box.max[2] : box.min[2]];
    const x = projectToNdc(frame, aspect, CAMERA_FOV_DEG, p)[0];
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  return hi - lo;
}

const modelArb = fc.record({
  h: fc.double({ min: 0.8, max: 1.6, noNaN: true }),
  d: fc.double({ min: 0.3, max: 0.5, noNaN: true }),
});

let worst: Record<string, number> = {};

function ratioMin(count: 2 | 3, aspect: number, model: Model): number {
  const slots = layoutSlots(count, aspect);
  const boxes = slots.map((s, i) => boxAt(s.x, s.z, model));
  const frame = fitCameraToBox(union(boxes), aspect);
  let min = Infinity;
  boxes.forEach((b) => {
    const alone = boxAt(0, 0, model);
    const aloneW = projectedWidth(alone, fitCameraToBox(alone, aspect), aspect);
    min = Math.min(min, projectedWidth(b, frame, aspect) / aloneW);
  });
  return min;
}

// Feature: omuziki-studio, Property 57: Instruments keep at least the Size_Floor of their alone width
describe('Property 57', () => {
  it('SIZE_FLOOR is not below the design table', () => {
    // **Validates: Requirements 20.2**
    for (const o of ['portrait', 'landscape'] as const) {
      expect(SIZE_FLOOR[o][1]).toBeGreaterThanOrEqual(1);
      for (const n of [2, 3] as const) expect(SIZE_FLOOR[o][n]).toBeGreaterThanOrEqual(DESIGN_FLOOR[o][n]);
    }
  });

  it('smallest instrument keeps at least the floor of its alone width', () => {
    // **Validates: Requirements 20.2**
    worst = {};
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 3 }),
        fc.double({ min: 0.4, max: 2.4, noNaN: true }),
        modelArb,
        (count, aspect, model) => {
          const c = count as 2 | 3;
          const orientation = aspect < 1 ? 'portrait' : 'landscape';
          const r = ratioMin(c, aspect, model);
          const key = `${orientation} ${c}`;
          worst[key] = Math.min(worst[key] ?? Infinity, r);
          expect(r).toBeGreaterThanOrEqual(SIZE_FLOOR[orientation][c]);
        },
      ),
      { numRuns: 300 },
    );
    console.log('Measured Size_Floor minimums', JSON.stringify(worst));
  });
});
