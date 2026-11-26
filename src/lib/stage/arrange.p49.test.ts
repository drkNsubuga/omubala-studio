import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { ARENA, clampToPlatform, footprintHalf } from './arrange';

const coord = fc.double({ min: -50, max: 50, noNaN: true }).map((v) => (v === 0 ? 0 : v));
const rot = fc.double({ min: -180, max: 180, noNaN: true }).map((v) => (v === 0 ? 0 : v));

// Feature: omuziki-studio, Property 49: clampToPlatform keeps the footprint inside the Arrange_Area
describe('Property 49', () => {
  it('keeps the footprint inside ARENA, keeps rotY, is idempotent', () => {
    // **Validates: Requirements 22.4, 22.14**
    fc.assert(
      fc.property(coord, coord, rot, (x, z, rotY) => {
        const c = clampToPlatform({ x, z, rotY });
        const { hx, hz } = footprintHalf(rotY);
        expect(c.rotY).toBe(rotY);
        expect(c.x - hx).toBeGreaterThanOrEqual(ARENA.minX - 1e-9);
        expect(c.x + hx).toBeLessThanOrEqual(ARENA.maxX + 1e-9);
        expect(c.z - hz).toBeGreaterThanOrEqual(ARENA.minZ - 1e-9);
        expect(c.z + hz).toBeLessThanOrEqual(ARENA.maxZ + 1e-9);
        expect(clampToPlatform(c)).toEqual(c);
        if (
          x - hx >= ARENA.minX && x + hx <= ARENA.maxX &&
          z - hz >= ARENA.minZ && z + hz <= ARENA.maxZ
        ) {
          expect(c).toEqual({ x, z, rotY });
        }
      }),
      { numRuns: 100 },
    );
  });
});
