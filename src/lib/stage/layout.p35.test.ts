import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { layoutSlots, SLOT_GAP, ROW_PITCH_Z } from './layout';

const aspectArb = fc.option(fc.double({ min: 0.2, max: 4, noNaN: true }), { nil: undefined });

// Feature: omuziki-studio, Property 35: Layout slots never overlap (amended twice)
describe('Property 35', () => {
  it('returns count slots at scale 1 with no overlap and the column pitch in portrait', () => {
    // **Validates: Requirements 12.3, 12.6, 17.3, 20.1, 20.3**
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 3 }), aspectArb, (count, aspect) => {
        const slots = aspect === undefined ? layoutSlots(count) : layoutSlots(count, aspect);
        expect(slots).toHaveLength(count);
        for (const s of slots) expect(s.scale).toBe(1);
        for (let i = 0; i < slots.length; i++) {
          for (let j = i + 1; j < slots.length; j++) {
            const a = slots[i];
            const b = slots[j];
            const dx = Math.abs(a.x - b.x);
            const dz = Math.abs(a.z - b.z);
            const needX = (a.footprintWidth + b.footprintWidth) / 2 + SLOT_GAP;
            const needZ = (a.footprintDepth + b.footprintDepth) / 2;
            expect(dx >= needX - 1e-9 || dz >= needZ - 1e-9).toBe(true);
          }
        }
        if (aspect !== undefined && aspect < 1) {
          for (let i = 0; i + 1 < slots.length; i++) {
            expect(slots[i].z - slots[i + 1].z).toBeCloseTo(ROW_PITCH_Z, 9);
          }
        }
      }),
      { numRuns: 100 },
    );
  });

  it('clamps out-of-range counts to 1..3 and bad aspects to the row layout', () => {
    expect(layoutSlots(0)).toHaveLength(1);
    expect(layoutSlots(9)).toHaveLength(3);
    expect(layoutSlots(2, NaN)).toEqual(layoutSlots(2));
    expect(layoutSlots(2, -1)).toEqual(layoutSlots(2));
  });
});
