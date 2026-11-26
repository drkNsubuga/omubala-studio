import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { PICKER_IDS, MAX_ACTIVE, toggleActive, type PickerId } from './picker';

describe('Feature: omuziki-studio, Property 28: Active_Set size stays within 1 and 3', () => {
  /** **Validates: Requirements 12.1, 12.2** */
  it('size stays in 1..3 and a fourth id is refused with picker.limit', () => {
    const startSet = fc.uniqueArray(fc.constantFrom(...PICKER_IDS), { minLength: 1, maxLength: 3 });
    fc.assert(
      fc.property(startSet, fc.array(fc.constantFrom(...PICKER_IDS), { maxLength: 40 }), (start, toggles) => {
        let set: PickerId[] = start;
        for (const id of toggles) {
          const before = set;
          const r = toggleActive(set, id);
          expect(r.set.length).toBeGreaterThanOrEqual(1);
          expect(r.set.length).toBeLessThanOrEqual(MAX_ACTIVE);
          expect(new Set(r.set).size).toBe(r.set.length);
          if (!before.includes(id) && before.length === MAX_ACTIVE) {
            expect(r.set).toEqual(before);
            expect(r.messageKey).toBe('picker.limit');
          }
          set = r.set;
        }
      }),
      { numRuns: 100 },
    );
  });
});
