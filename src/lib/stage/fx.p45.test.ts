import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { frameCapFor } from './fx';

// Feature: omuziki-studio, Property 45: Frame cap only ever returns 30 or 60, and never 60 when capped
describe('Property 45', () => {
  it('returns 30 if any flag is set, 60 only when none are', () => {
    // **Validates: Requirements 17.11, 15.18**
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), (saver, slow, quiet) => {
        const cap = frameCapFor(saver, slow, quiet);
        expect([30, 60]).toContain(cap);
        expect(cap === 60).toBe(!saver && !slow && !quiet);
      }),
      { numRuns: 100 },
    );
  });
});
