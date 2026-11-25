import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseLesson } from './lesson-engine';

const goodEvent = fc.record({
  atMs: fc.integer({ min: 0, max: 100_000 }),
  targetId: fc.string({ minLength: 1, maxLength: 20 }),
});

// Malformed event: missing atMs or missing targetId.
const badEvent = fc.oneof(
  fc.record({ targetId: fc.string({ minLength: 1 }) }),
  fc.record({ atMs: fc.integer({ min: 0, max: 100_000 }) }),
  fc.constant({}),
);

const malformed = fc.oneof(
  // missing events
  fc.record({ id: fc.string() }),
  // non-array events
  fc.record({
    events: fc.oneof(fc.string(), fc.integer(), fc.boolean(), fc.constant(null), fc.object()),
  }),
  // an event missing atMs/targetId
  fc
    .tuple(fc.array(goodEvent, { maxLength: 5 }), badEvent, fc.array(goodEvent, { maxLength: 5 }))
    .map(([a, b, c]) => ({ events: [...a, b, ...c] })),
);

// Feature: omuziki-studio, Property 12: Malformed lesson files are reported, never thrown
describe('Property 12: Malformed lesson files are reported, never thrown', () => {
  it('returns ok:false with non-empty reason and does not throw', () => {
    /** **Validates: Requirements 4.6** */
    fc.assert(
      fc.property(malformed, (input) => {
        const r = parseLesson('bad.json', input);
        expect(r.ok).toBe(false);
        if (!r.ok) {
          expect(r.file).toBe('bad.json');
          expect(r.reason.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 100 },
    );
  });
});
