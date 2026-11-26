import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { ARENA, MIN_GAP, footprintHalf, settle, type Placement } from './arrange';

const placement = fc.record({
  x: fc.double({ min: ARENA.minX, max: ARENA.maxX, noNaN: true }),
  z: fc.double({ min: ARENA.minZ, max: ARENA.maxZ, noNaN: true }),
  rotY: fc.double({ min: -180, max: 180, noNaN: true }),
});

// Feature: omuziki-studio, Property 50: settle keeps instruments apart and inside the area
describe('Property 50', () => {
  it('returns separated, in-area placements of the same length and never null', () => {
    // **Validates: Requirements 22.4, 22.12**
    fc.assert(
      fc.property(fc.array(placement, { minLength: 1, maxLength: 3 }), (items: Placement[]) => {
        const out = settle(items);
        expect(out).not.toBeNull();
        const r = out as Placement[];
        expect(r).toHaveLength(items.length);
        r.forEach((p, i) => {
          expect(p.rotY).toBe(items[i].rotY);
          const { hx, hz } = footprintHalf(p.rotY);
          expect(p.x - hx).toBeGreaterThanOrEqual(ARENA.minX - 1e-9);
          expect(p.x + hx).toBeLessThanOrEqual(ARENA.maxX + 1e-9);
          expect(p.z - hz).toBeGreaterThanOrEqual(ARENA.minZ - 1e-9);
          expect(p.z + hz).toBeLessThanOrEqual(ARENA.maxZ + 1e-9);
        });
        for (let i = 0; i < r.length; i++) {
          for (let j = i + 1; j < r.length; j++) {
            const a = footprintHalf(r[i].rotY);
            const b = footprintHalf(r[j].rotY);
            const ok =
              Math.abs(r[i].x - r[j].x) >= a.hx + b.hx + MIN_GAP - 1e-9 ||
              Math.abs(r[i].z - r[j].z) >= a.hz + b.hz + MIN_GAP - 1e-9;
            expect(ok).toBe(true);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});
