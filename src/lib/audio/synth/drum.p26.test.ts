import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { rattleOffsets } from './drum';

describe('Feature: omuziki-studio, Property 26: Rattle grain offsets stay within the spread window', () => {
  /** **Validates: Requirements 10.4** */
  it('returns exactly `grains` offsets, each within [0, spreadSec]', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 64 }),
        fc.double({ min: 0.001, max: 1, noNaN: true }),
        fc.integer({ min: 0, max: 0xffffffff }),
        (grains, spreadSec, seed) => {
          const offs = rattleOffsets(grains, spreadSec, seed);
          expect(offs).toHaveLength(grains);
          for (const o of offs) {
            expect(o).toBeGreaterThanOrEqual(0);
            expect(o).toBeLessThanOrEqual(spreadSec);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
