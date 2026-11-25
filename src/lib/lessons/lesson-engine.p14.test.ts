import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { summarize, type HitGrade } from './lesson-engine';

// Feature: omuziki-studio, Property 14: Score summary totals equal the number of graded hits
describe('Property 14: Score summary totals equal the number of graded hits', () => {
  it('perfect + good + miss === total === input length', () => {
    /** **Validates: Requirements 4.5** */
    const grade = fc.constantFrom<HitGrade>('perfect', 'good', 'miss');
    fc.assert(
      fc.property(fc.array(grade, { maxLength: 200 }), (grades) => {
        const s = summarize(grades);
        expect(s.total).toBe(grades.length);
        expect(s.perfect + s.good + s.miss).toBe(s.total);
        for (const k of ['perfect', 'good', 'miss'] as const) {
          expect(s[k]).toBe(grades.filter((g) => g === k).length);
        }
      }),
      { numRuns: 100 },
    );
  });
});
