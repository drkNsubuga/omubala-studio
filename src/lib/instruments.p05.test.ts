import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadTargets } from './instruments';
import { validTuning } from './instruments.arb';

// Feature: omuziki-studio, Property 5: Pitched instruments reflect Tuning_Data
describe('Feature: omuziki-studio, Property 5: Pitched instruments reflect Tuning_Data', () => {
  it('has exactly n Targets per pitched instrument with matching freqHz in order', () => {
    // **Validates: Requirements 2.2, 2.6, 2.8, 2.9, 2.10**
    fc.assert(
      fc.property(validTuning, (tuning) => {
        const { targets } = loadTargets(tuning);
        for (const id of ['xylophone', 'adungu', 'akogo', 'enkwanzi']) {
          const expected = tuning.find((e) => e.instrumentId === id)!.keys!;
          const actual = targets.filter((t) => t.instrumentId === id);
          expect(actual.map((t) => t.freqHz)).toEqual(expected.map((k) => k.freqHz));
        }
      }),
      { numRuns: 100 },
    );
  });
});
