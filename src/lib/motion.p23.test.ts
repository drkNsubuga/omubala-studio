import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { presentationFor } from './motion';

// Feature: omuziki-studio, Property 23: Reduced motion yields the static presentation
describe('Feature: omuziki-studio, Property 23: Reduced motion yields the static presentation', () => {
  it('maps any boolean to the matching presentation', () => {
    // **Validates: Requirements 7.4, 7.6, 7.7**
    fc.assert(
      fc.property(fc.boolean(), (reduced) => {
        const p = presentationFor(reduced);
        if (reduced) {
          expect(p.mode).toBe('static');
          expect(p.animation).toBe(false);
          expect(p.glowPulse).toBe(false);
          expect(p.feedback).toBe('colour-change');
        } else {
          expect(p.mode).toBe('animated');
        }
      }),
      { numRuns: 100 },
    );
  });
});
