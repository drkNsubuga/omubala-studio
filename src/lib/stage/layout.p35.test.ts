import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { layoutSlots, SLOT_GAP } from './layout';

// Feature: omuziki-studio, Property 35: Layout slots never overlap (amended)
describe('Property 35', () => {
  it('returns count slots at scale 1 spaced by half the widths plus SLOT_GAP', () => {
    // **Validates: Requirements 12.3, 12.6, 17.3**
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 3 }), (count) => {
        const slots = layoutSlots(count);
        expect(slots).toHaveLength(count);
        for (const s of slots) expect(s.scale).toBe(1);
        for (let i = 0; i + 1 < slots.length; i++) {
          const d = Math.abs(slots[i + 1].x - slots[i].x);
          const need = (slots[i].footprintWidth + slots[i + 1].footprintWidth) / 2 + SLOT_GAP;
          expect(d).toBeGreaterThanOrEqual(need - 1e-9);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('clamps out-of-range counts to 1..3', () => {
    expect(layoutSlots(0)).toHaveLength(1);
    expect(layoutSlots(9)).toHaveLength(3);
  });
});
