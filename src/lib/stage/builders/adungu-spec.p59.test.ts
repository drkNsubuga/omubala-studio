import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { STRING_AMP, STRING_VIB_MS, stringOffset } from './adungu-spec';

// Feature: omuziki-studio, Property 59: String vibration is bounded, pinned at the ends, and finishes
// **Validates: Requirements 21.5, 21.6**
describe('Property 59: String vibration', () => {
  const uArb = fc.double({ min: 0, max: 1, noNaN: true });
  const ageArb = fc.oneof(
    fc.double({ min: -1e6, max: 1e6, noNaN: true }),
    fc.double({ min: 0, max: STRING_VIB_MS, noNaN: true }),
  );

  it('is bounded by STRING_AMP', () => {
    fc.assert(
      fc.property(uArb, ageArb, (u, age) => {
        expect(Math.abs(stringOffset(u, age, false))).toBeLessThanOrEqual(STRING_AMP);
      }),
      { numRuns: 100 },
    );
  });

  it('is zero at the ends, before the hit, and after STRING_VIB_MS', () => {
    fc.assert(
      fc.property(uArb, ageArb, fc.double({ min: STRING_VIB_MS, max: 1e7, noNaN: true }), (u, age, late) => {
        expect(Math.abs(stringOffset(0, age, false))).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(stringOffset(1, age, false))).toBeLessThanOrEqual(1e-9);
        expect(stringOffset(u, late, false)).toBe(0);
        expect(stringOffset(u, -Math.abs(age) - 1, false)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });

  it('is zero under reduced motion', () => {
    fc.assert(
      fc.property(uArb, ageArb, (u, age) => {
        expect(stringOffset(u, age, true)).toBe(0);
      }),
      { numRuns: 100 },
    );
  });
});
