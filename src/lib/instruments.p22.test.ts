import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadTargets, type TuningEntry } from './instruments';
import { otherEntries } from './instruments.arb';

const badCount = fc.oneof(fc.constantFrom(0, 7, 50), fc.integer({ min: 50, max: 120 }), fc.integer({ min: 0, max: 7 }));

// Feature: omuziki-studio, Property 22: Invalid xylophone leaves other instruments playable
describe('Feature: omuziki-studio, Property 22: Invalid xylophone leaves other instruments playable', () => {
  it('omits xylophone, keeps the other five, applies no substitute tuning', () => {
    // **Validates: Requirements 2.14**
    fc.assert(
      fc.property(badCount, otherEntries, (k, rest) => {
        const xylo: TuningEntry = {
          instrumentId: 'xylophone',
          name: 'TBC',
          status: 'TBC',
          keys: Array.from({ length: k }, (_, i) => ({ freqHz: 200 + i, name: 'TBC' })),
        };
        const { targets } = loadTargets([...rest, xylo]);
        const baseline = loadTargets(rest).targets;
        expect(targets.some((t) => t.instrumentId === 'xylophone')).toBe(false);
        expect(targets).toEqual(baseline);
        expect(new Set(targets.map((t) => t.instrumentId.split('-')[0]))).toEqual(
          new Set(['drum', 'flute', 'adungu', 'akogo', 'enkwanzi']),
        );
      }),
      { numRuns: 100 },
    );
  });
});
