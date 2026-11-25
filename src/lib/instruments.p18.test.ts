import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadTargets } from './instruments';
import { validTuning } from './instruments.arb';

// Feature: omuziki-studio, Property 18: Every Target has a non-empty accessible label
describe('Feature: omuziki-studio, Property 18: Every Target has a non-empty accessible label', () => {
  it('every Target has a non-empty label', () => {
    // **Validates: Requirements 7.2**
    fc.assert(
      fc.property(validTuning, (tuning) => {
        const { targets } = loadTargets(tuning);
        expect(targets.length).toBeGreaterThan(0);
        for (const t of targets) expect(t.label.trim().length).toBeGreaterThan(0);
      }),
      { numRuns: 100 },
    );
  });
});
