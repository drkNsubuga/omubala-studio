import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { eventsBetween } from './take';
import { noteEvents } from './take.arb';
describe('Feature: omuziki-studio, Property 60: eventsBetween partitions a Take across consecutive windows', () => {
  /** **Validates: Requirements 23.6, 23.7, 25.13** */
  it('consecutive windows return each event exactly once', () => {
    fc.assert(
      fc.property(noteEvents, fc.array(fc.integer({ min: 1, max: 700 }), { minLength: 1, maxLength: 8 }), (raw, steps) => {
        const events = [...raw].sort((a, b) => a.t - b.t).map((e) => ({ ...e, t: Math.max(0, e.t) }));
        let from = 0;
        const got: unknown[] = [];
        for (const s of steps) {
          got.push(...eventsBetween(events, from, from + s));
          from += s;
        }
        expect(got).toEqual(events.filter((e) => e.t < from));
        expect(eventsBetween(events, 10, 10)).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });
});
