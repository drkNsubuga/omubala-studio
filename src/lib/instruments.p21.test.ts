import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadTargets, FUTURE_INSTRUMENTS } from './instruments';
import { validTuning } from './instruments.arb';

// Feature: omuziki-studio, Property 21: Future instruments never become Targets
describe('Feature: omuziki-studio, Property 21: Future instruments never become Targets', () => {
  it('FUTURE_INSTRUMENTS has exactly the six names', () => {
    expect([...FUTURE_INSTRUMENTS].sort()).toEqual(
      ['endongo', 'endingidi', 'ennanga', 'sekitulege', 'ensaasi/endege', 'agwara/amakondeere'].sort(),
    );
  });

  it('no Target belongs to a Future_Instrument', () => {
    // **Validates: Requirements 8.5**
    fc.assert(
      fc.property(validTuning, (tuning) => {
        const { targets } = loadTargets(tuning);
        for (const t of targets) expect(FUTURE_INSTRUMENTS).not.toContain(t.instrumentId);
      }),
      { numRuns: 100 },
    );
  });
});
