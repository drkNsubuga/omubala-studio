import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadTargets, type TuningEntry } from './instruments';
import { validTuning } from './instruments.arb';

const DRUMS = ['drum-engalabi', 'drum-high', 'drum-low', 'drum-mid'];

// Feature: omuziki-studio, Property 24: Four drums, each with a centre and an edge zone
describe('Feature: omuziki-studio, Property 24: Four drums, each with a centre and an edge zone', () => {
  /** **Validates: Requirements 2.1** */
  it('always yields four drums with one centre and one edge each', () => {
    fc.assert(
      fc.property(
        fc.oneof(validTuning, fc.constant([] as TuningEntry[]), fc.array(fc.constant(null as unknown as TuningEntry))),
        (tuning) => {
          const { targets } = loadTargets(tuning);
          const drums = targets.filter((t) => t.instrumentId.startsWith('drum-'));
          expect([...new Set(drums.map((t) => t.instrumentId))].sort()).toEqual(DRUMS);
          for (const d of DRUMS) {
            const of = drums.filter((t) => t.instrumentId === d);
            expect(of.filter((t) => t.zone === 'centre')).toHaveLength(1);
            expect(of.filter((t) => t.zone === 'edge')).toHaveLength(1);
            expect(of).toHaveLength(2);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
