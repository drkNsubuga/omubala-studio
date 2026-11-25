import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { checkBudget } from './check-budget';

// Feature: omuziki-studio, Property 16: Budget check fails exactly on an exceeded limit
describe('Property 16: budget check fails exactly on an exceeded limit', () => {
  const names = ['a', 'b', 'c', 'd'];
  const sizes = fc.array(
    fc.record({ name: fc.constantFrom(...names), bytes: fc.integer({ min: 0, max: 1000 }) }),
    { maxLength: 12 },
  );
  const limits = fc.record({
    a: fc.integer({ min: 0, max: 1000 }),
    b: fc.integer({ min: 0, max: 1000 }),
    c: fc.integer({ min: 0, max: 1000 }),
    d: fc.integer({ min: 0, max: 1000 }),
  });

  it('ok:false naming an exceeding bundle iff one exists', () => {
    // **Validates: Requirements 6.3**
    fc.assert(
      fc.property(sizes, limits, (s, l) => {
        const result = checkBudget(s, l);
        const exceeded = s.filter((x) => x.bytes > l[x.name as keyof typeof l]);
        if (exceeded.length === 0) {
          expect(result.ok).toBe(true);
        } else {
          expect(result.ok).toBe(false);
          if (!result.ok) {
            expect(exceeded.some((x) => x.name === result.name && x.bytes === result.bytes)).toBe(true);
            expect(result.bytes).toBeGreaterThan(result.limit);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});
