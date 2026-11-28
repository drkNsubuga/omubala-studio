import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { dancerGapForAspect } from './frame';

// Feature: stage-fit-all-devices, Property 59: Gap_Function fallback for invalid aspect
describe('Property 59', () => {
  it('Gap_Function fallback for invalid aspect', () => {
    // **Validates: Requirements 1.3**
    const invalid = fc.oneof(
      fc.constantFrom(NaN, Infinity, -Infinity, 0, -0),
      fc.double({ min: -1e6, max: 0, noNaN: true }),
    );
    fc.assert(
      fc.property(invalid, (aspect) => {
        expect(dancerGapForAspect(aspect)).toBe(dancerGapForAspect(1));
      }),
      { numRuns: 200 },
    );
  });
});

