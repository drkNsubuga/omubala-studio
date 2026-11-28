import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { normaliseDeg } from './arrange';
import { ringAngleDelta } from './dial';

const coord = fc.double({ min: -1000, max: 1000, noNaN: true });
// pointer samples at least 1 px from the centre so the angle is defined
const pointer = fc
  .record({ r: fc.double({ min: 1, max: 500, noNaN: true }), a: fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }) });

describe('Feature: arrange-dial-notation-i18n, Property 9: Ring drag rotates by the angular change of the pointer', () => {
  it('rotY + ringAngleDelta equals rotY + true pointer angle change, mod 360', () => {
    // **Validates: Requirements 2.1**
    fc.assert(
      fc.property(
        coord,
        coord,
        pointer,
        pointer,
        fc.double({ min: -180, max: 180, noNaN: true }),
        (cx, cy, p0, p1, rotY) => {
          const centre = { x: cx, y: cy };
          const from = { x: cx + p0.r * Math.cos(p0.a), y: cy + p0.r * Math.sin(p0.a) };
          const to = { x: cx + p1.r * Math.cos(p1.a), y: cy + p1.r * Math.sin(p1.a) };
          const trueDelta = ((p1.a - p0.a) * 180) / Math.PI;
          const got = normaliseDeg(rotY + ringAngleDelta(centre, from, to));
          const want = normaliseDeg(rotY + trueDelta);
          const diff = Math.abs(normaliseDeg(got - want));
          expect(diff).toBeLessThan(1e-6);
        },
      ),
      { numRuns: 200 },
    );
  });
});
