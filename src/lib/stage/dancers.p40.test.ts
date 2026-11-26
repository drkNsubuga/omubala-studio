import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { BACK_GAP, DANCER_SEPARATION, dancerCount, placeDancers } from './dancers';

// Feature: omuziki-studio, Property 40: Dancer placement matches the requested count, stays separated, and stays behind the instruments
describe('Property 40', () => {
  it('returns the requested count, separated, behind the instruments, with distinct phases', () => {
    // **Validates: Requirements 15.6, 15.7, 14.9**
    fc.assert(
      fc.property(
        fc.constantFrom('off', 'lead', 'group'),
        fc.constantFrom('both', 'male', 'female'),
        fc.double({ min: 0.01, max: 10, noNaN: true }),
        fc.double({ min: -5, max: 5, noNaN: true }),
        (mode, who, halfWidth, frontZ) => {
          const slots = placeDancers({ mode, who }, { halfWidth, frontZ });
          expect(slots).toHaveLength(dancerCount(mode, who));
          for (const s of slots) expect(s.z).toBeLessThan(frontZ - BACK_GAP);
          for (let i = 0; i < slots.length; i++) {
            for (let j = i + 1; j < slots.length; j++) {
              const d = Math.hypot(slots[i].x - slots[j].x, slots[i].z - slots[j].z);
              expect(d).toBeGreaterThanOrEqual(DANCER_SEPARATION - 1e-9);
              expect(slots[i].phase).not.toBe(slots[j].phase);
            }
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
