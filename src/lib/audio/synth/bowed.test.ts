import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { bowPlan, glideTimeSec, BRISK_GAP_S, PHRASE_GAP_S, GLIDE_MIN_S, GLIDE_MAX_S, SCOOP_MIN_CENTS, SCOOP_MAX_CENTS, REVERSAL_HORIZON_S } from './bowed';

describe('endingidi glide', () => {
  it('is 25 to 60 ms, grows with the leap, and is 0 without a valid pitch', () => {
    for (const [a, b] of [[220, 247], [220, 440], [220, 220.5], [100, 900]]) {
      const g = glideTimeSec(a, b);
      expect(g).toBeGreaterThanOrEqual(GLIDE_MIN_S);
      expect(g).toBeLessThanOrEqual(GLIDE_MAX_S);
    }
    expect(glideTimeSec(220, 440)).toBeGreaterThan(glideTimeSec(220, 233));
    for (const [a, b] of [[0, 220], [Number.NaN, 220], [220, -1]]) expect(glideTimeSec(a, b)).toBe(0);
  });
});

describe('Feature: omuziki-studio, Property 87: each bow stroke is plausible, brisk notes are crisp and long notes scoop, swell and change bow', () => {
  /** **Validates: endingidi bowing guideline** */
  it('holds', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 100, max: 900, noNaN: true }),
        fc.oneof(fc.double({ min: 0, max: 5, noNaN: true }), fc.constant(Infinity)),
        fc.option(fc.double({ min: 100, max: 900, noNaN: true }), { nil: undefined }),
        fc.integer({ min: 0, max: 2 ** 31 }),
        (f, gap, from, seed) => {
          const p = bowPlan(f, gap, from, seed);
          expect(p.attackSec).toBeGreaterThan(0);
          expect(p.attackSec).toBeLessThanOrEqual(0.1);
          expect(p.biteLevel).toBeGreaterThan(0);
          expect(p.biteLevel).toBeLessThanOrEqual(1);
          if (p.glideSec > 0) {
            expect(p.glideSec).toBeGreaterThanOrEqual(GLIDE_MIN_S);
            expect(p.glideSec).toBeLessThanOrEqual(GLIDE_MAX_S);
            expect(p.scoopCents).toBe(0); // a slide and a scoop never stack
          }
          if (p.scoopCents > 0) {
            expect(p.scoopCents).toBeGreaterThanOrEqual(SCOOP_MIN_CENTS);
            expect(p.scoopCents).toBeLessThanOrEqual(SCOOP_MAX_CENTS);
          }
          if (gap < BRISK_GAP_S) {
            expect(p.brisk).toBe(true);
            expect(p.reversals).toHaveLength(0);
            expect(p.scoopCents).toBe(0);
          } else {
            expect(p.brisk).toBe(false);
            expect(p.swellDepth).toBeGreaterThan(0);
            if (!(from !== undefined && gap < PHRASE_GAP_S && from !== f)) expect(p.scoopCents).toBeGreaterThan(0);
            let last = 0;
            for (const r of p.reversals) {
              expect(r.t).toBeGreaterThan(last + 1.2);
              expect(r.t).toBeLessThan(REVERSAL_HORIZON_S);
              expect(r.level).toBeGreaterThan(0);
              last = r.t;
            }
            expect(p.reversals.length).toBeGreaterThanOrEqual(3);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
  it('is repeatable for a seed and varies between seeds', () => {
    expect(bowPlan(220, Infinity, undefined, 4)).toEqual(bowPlan(220, Infinity, undefined, 4));
    expect(bowPlan(220, Infinity, undefined, 4)).not.toEqual(bowPlan(220, Infinity, undefined, 5));
  });
});
