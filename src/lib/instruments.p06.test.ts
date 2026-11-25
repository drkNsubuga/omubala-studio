import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { tbcInstrumentIds, type TuningEntry } from './instruments';

const entry = fc.record({
  instrumentId: fc.string({ minLength: 1, maxLength: 10 }),
  name: fc.string({ maxLength: 8 }),
  status: fc.constantFrom<'TBC' | 'confirmed'>('TBC', 'confirmed'),
}) as fc.Arbitrary<TuningEntry>;

// Feature: omuziki-studio, Property 6: TBC badge set matches TBC status
describe('Feature: omuziki-studio, Property 6: TBC badge set matches TBC status', () => {
  it('returns exactly the instrumentIds whose status is TBC', () => {
    // **Validates: Requirements 2.5, 8.1**
    fc.assert(
      fc.property(fc.array(entry, { maxLength: 20 }), (tuning) => {
        const got = new Set(tbcInstrumentIds(tuning));
        const want = new Set(tuning.filter((e) => e.status === 'TBC').map((e) => e.instrumentId));
        expect(got).toEqual(want);
      }),
      { numRuns: 100 },
    );
  });
});
