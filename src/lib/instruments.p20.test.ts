import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadTargets, type TuningEntry } from './instruments';
import { otherEntries } from './instruments.arb';

const count = fc.oneof(fc.constantFrom(0, 7, 8, 49, 50), fc.integer({ min: 0, max: 120 }));

// Feature: omuziki-studio, Property 20: Xylophone key count is validated against 8..49
describe('Feature: omuziki-studio, Property 20: Xylophone key count is validated against 8..49', () => {
  it('reports exactly one xylophone error iff k is outside 8..49', () => {
    // **Validates: Requirements 2.7**
    fc.assert(
      fc.property(count, otherEntries, (k, rest) => {
        const xylo: TuningEntry = {
          instrumentId: 'xylophone',
          name: 'TBC',
          status: 'TBC',
          keys: Array.from({ length: k }, (_, i) => ({ freqHz: 200 + i, name: 'TBC' })),
        };
        const { errors } = loadTargets([...rest, xylo]);
        const xyloErrors = errors.filter((e) => e.instrumentId === 'xylophone');
        if (k >= 8 && k <= 49) {
          expect(xyloErrors).toHaveLength(0);
        } else {
          expect(xyloErrors).toHaveLength(1);
          expect(xyloErrors[0].keyCount).toBe(k);
          expect(xyloErrors[0].reason).toContain('xylophone');
          expect(xyloErrors[0].reason).toContain(String(k));
        }
      }),
      { numRuns: 100 },
    );
  });
});
