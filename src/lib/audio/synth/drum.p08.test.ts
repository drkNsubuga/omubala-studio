import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { drumParams } from './drum';

describe('Feature: omuziki-studio, Property 8: Centre and edge produce different timbre parameters', () => {
  /** **Validates: Requirements 3.3** */
  it('centre and edge differ in noiseMix or filterHz', () => {
    fc.assert(
      fc.property(fc.constant(null), () => {
        const c = drumParams('centre');
        const e = drumParams('edge');
        expect(c.noiseMix !== e.noiseMix || c.filterHz !== e.filterHz).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
