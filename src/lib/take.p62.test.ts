import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { normaliseEvents, pairNotes } from './take';
import { noteEvents } from './take.arb';
describe('Feature: omuziki-studio, Property 62: normaliseEvents yields ordered, paired events and is idempotent', () => {
  /** **Validates: Requirements 23.3, 25.8** */
  it('ordered, paired, in range, idempotent', () => {
    fc.assert(
      fc.property(noteEvents, fc.integer({ min: 0, max: 3000 }), (raw, end) => {
        const a = normaliseEvents(raw, end);
        for (let i = 1; i < a.length; i++) expect(a[i].t).toBeGreaterThanOrEqual(a[i - 1].t);
        expect(a.every((e) => e.t >= 0 && e.t <= end)).toBe(true);
        expect(pairNotes(a).every((p) => p.upT !== null)).toBe(true);
        expect(normaliseEvents(a, end)).toEqual(a);
      }),
      { numRuns: 100 },
    );
  });
});
