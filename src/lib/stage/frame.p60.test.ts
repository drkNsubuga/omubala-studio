import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { dancerGapForAspect } from './frame';

// Feature: stage-fit-all-devices, Property 60: Gap_Function is monotonic non-increasing in aspect
describe('Property 60', () => {
  it('Gap_Function is monotonic non-increasing in aspect', () => {
    // **Validates: Requirements 1.1, 1.2**
    const fin = fc.double({ min: 0.001, max: 1e6, noNaN: true, noDefaultInfinity: true });
    fc.assert(
      fc.property(fin, fin, (x, y) => {
        const a1 = Math.min(x, y);
        const a2 = Math.max(x, y);
        expect(dancerGapForAspect(a1)).toBeGreaterThanOrEqual(dancerGapForAspect(a2));
      }),
      { numRuns: 200 },
    );
  });
});

