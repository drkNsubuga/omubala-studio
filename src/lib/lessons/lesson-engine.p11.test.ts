import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseLesson } from './lesson-engine';

// Feature: omuziki-studio, Property 11: Lesson parsing round-trips well-formed input
describe('Property 11: Lesson parsing round-trips well-formed input', () => {
  it('returns ok with events equal to input', () => {
    /** **Validates: Requirements 4.1** */
    const event = fc.record({
      atMs: fc.integer({ min: 0, max: 600_000 }),
      targetId: fc.string({ minLength: 1, maxLength: 20 }),
    });
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string({ minLength: 1 }),
          instrumentId: fc.string({ minLength: 1 }),
          status: fc.constant('TBC'),
          events: fc.array(event, { minLength: 1, maxLength: 30 }),
        }),
        (lesson) => {
          const r = parseLesson('x.json', lesson);
          expect(r.ok).toBe(true);
          if (r.ok) expect(r.lesson.events).toEqual(lesson.events);
        },
      ),
      { numRuns: 100 },
    );
  });
});
