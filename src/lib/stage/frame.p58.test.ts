import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { dancerGapForAspect, GAP_MIN, GAP_MAX } from './frame';

// Feature: stage-fit-all-devices, Property 58: Gap_Function totality and range
describe('Property 58', () => {
  it('Gap_Function totality and range', () => {
    // **Validates: Requirements 1.1, 1.2**
    fc.assert(
      fc.property(fc.double({ min: -1e6, max: 1e6, noNaN: true, noDefaultInfinity: true }), (aspect) => {
        const g = dancerGapForAspect(aspect);
        expect(Number.isFinite(g)).toBe(true);
        expect(g).toBeGreaterThanOrEqual(GAP_MIN);
        expect(g).toBeLessThanOrEqual(GAP_MAX);
      }),
      { numRuns: 200 },
    );
  });
});

