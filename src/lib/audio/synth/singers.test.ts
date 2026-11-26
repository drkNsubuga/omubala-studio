import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { chorusPlan, CHORUS_SIZE } from './singers';

describe('Feature: omuziki-studio, Property 85: the chorus has several different people, women and men, starting a little apart', () => {
  /** **Validates: background singers sound like a chorus of real people** */
  it('holds for any seed', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), (seed) => {
        const c = chorusPlan(seed);
        expect(c).toHaveLength(CHORUS_SIZE);
        expect(c[0].onsetS).toBe(0);
        expect(c.some((v) => v.pitchRatio === 0.5)).toBe(true);
        expect(c.some((v) => v.pitchRatio === 1)).toBe(true);
        for (const v of c) {
          expect(v.onsetS).toBeGreaterThanOrEqual(0);
          expect(v.onsetS).toBeLessThanOrEqual(0.09);
          expect(Math.abs(v.cents)).toBeLessThanOrEqual(14);
          expect(v.vibHz).toBeGreaterThanOrEqual(4.6);
          expect(v.vibHz).toBeLessThanOrEqual(5.9);
          expect(v.vibCents).toBeLessThanOrEqual(28);
          expect(v.scoopCents).toBeGreaterThanOrEqual(40);
          expect(v.gain).toBeGreaterThan(0);
          expect(v.gain).toBeLessThanOrEqual(1);
          expect(v.breath).toBeLessThan(0.11);
        }
        // Voices are not copies of each other.
        expect(new Set(c.map((v) => v.vibHz.toFixed(6))).size).toBe(CHORUS_SIZE);
        expect(new Set(c.map((v) => v.cents.toFixed(6))).size).toBe(CHORUS_SIZE);
      }),
      { numRuns: 100 },
    );
  });
  it('is repeatable for a seed and varies between seeds', () => {
    expect(chorusPlan(9)).toEqual(chorusPlan(9));
    expect(chorusPlan(9)).not.toEqual(chorusPlan(10));
    expect(chorusPlan(Number.NaN)).toHaveLength(CHORUS_SIZE);
  });
});
