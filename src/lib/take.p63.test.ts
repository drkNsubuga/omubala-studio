import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { planActivation } from './take';
import { PICKER_IDS, MAX_ACTIVE } from './picker';
describe('Feature: omuziki-studio, Property 63: planActivation keeps the limit and restores to a known set', () => {
  /** **Validates: Requirements 23.8, 23.9, 23.10** */
  it('active never exceeds the limit; unchanged means identical', () => {
    const ids = fc.constantFrom(...PICKER_IDS);
    fc.assert(
      fc.property(
        fc.uniqueArray(ids, { minLength: 1, maxLength: 3 }),
        fc.uniqueArray(ids, { maxLength: 6 }),
        (cur, needed) => {
          const r = planActivation(cur, needed);
          expect(r.active.length).toBeLessThanOrEqual(MAX_ACTIVE);
          expect(r.active.length).toBeGreaterThanOrEqual(1);
          if (r.unchanged) expect(r.active).toEqual(cur);
          else {
            expect(r.active).toEqual(needed.slice(0, MAX_ACTIVE));
            expect([...r.active, ...r.undisplayed]).toEqual(needed);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
