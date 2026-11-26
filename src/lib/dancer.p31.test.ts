import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { dancerAlpha, FADE_MS, FADE_START_MS } from './dancer';

// Feature: omuziki-studio, Property 31: Ghost_Dancer fades out within 2 seconds of the last hit
describe('Property 31', () => {
  it('alpha is 1, then non-increasing in (0,1), then 0', () => {
    // **Validates: Requirements 13.3**
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 10000, noNaN: true }),
        fc.double({ min: 0, max: 10000, noNaN: true }),
        (a, b) => {
          const [m1, m2] = a <= b ? [a, b] : [b, a];
          const end = FADE_START_MS + FADE_MS;
          const alpha = dancerAlpha(m1);
          if (m1 <= FADE_START_MS) expect(alpha).toBe(1);
          else if (m1 < end) {
            expect(alpha).toBeGreaterThan(0);
            expect(alpha).toBeLessThan(1);
          } else expect(alpha).toBe(0);
          expect(dancerAlpha(m2)).toBeLessThanOrEqual(alpha);
        },
      ),
      { numRuns: 100 },
    );
  });
});
