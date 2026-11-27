import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { qualityFor, levelFor, pixelRatioFor, detailOf, LEVELS, type QualityInput } from './quality';

const arb = fc.record({
  tier: fc.constantFrom('low', 'mid', 'high') as fc.Arbitrary<'low' | 'mid' | 'high'>,
  dpr: fc.double({ min: 0.5, max: 4, noNaN: true }),
  saver: fc.boolean(),
  slow: fc.boolean(),
}) as fc.Arbitrary<QualityInput>;

describe('Feature: omuziki-studio, Property 88: quality only ever goes down with saving or slowness, and costs fall with the level', () => {
  /** **Validates: device-based performance scaling** */
  it('holds', () => {
    fc.assert(
      fc.property(arb, (i) => {
        const base = LEVELS.indexOf(levelFor({ ...i, saver: false, slow: false }));
        expect(LEVELS.indexOf(levelFor(i))).toBeLessThanOrEqual(base);
        expect(LEVELS.indexOf(levelFor({ ...i, saver: true }))).toBeLessThanOrEqual(LEVELS.indexOf(levelFor({ ...i, saver: false })));
        expect(LEVELS.indexOf(levelFor({ ...i, slow: true }))).toBeLessThanOrEqual(LEVELS.indexOf(levelFor({ ...i, slow: false })));
        const q = qualityFor(i);
        expect(q.maxPixelRatio).toBeGreaterThanOrEqual(1);
        expect(q.maxPixelRatio).toBeLessThanOrEqual(2);
        expect(q.maxDancers).toBeGreaterThanOrEqual(1);
      }),
      { numRuns: 100 },
    );
  });
  it('detail and cost never grow from low to high', () => {
    const at = (tier: 'low' | 'mid' | 'high') => detailOf(qualityFor({ tier, dpr: 2, saver: false, slow: false }));
    const [lo, mid, hi] = [at('low'), at('mid'), at('high')];
    for (const k of ['foldSegments', 'foldRings', 'strandScale', 'hairScale', 'maxDancers'] as const) {
      expect(lo[k]).toBeLessThanOrEqual(mid[k]);
      expect(mid[k]).toBeLessThanOrEqual(hi[k]);
    }
    expect(lo.clothEvery).toBeGreaterThanOrEqual(mid.clothEvery);
    expect(mid.clothEvery).toBeGreaterThanOrEqual(hi.clothEvery);
  });
  it('saver and slow each step down one level and stop at low', () => {
    expect(levelFor({ tier: 'high', dpr: 2, saver: true, slow: false })).toBe('mid');
    expect(levelFor({ tier: 'high', dpr: 2, saver: true, slow: true })).toBe('low');
    expect(levelFor({ tier: 'low', dpr: 2, saver: true, slow: true })).toBe('low');
  });
});

describe('Feature: omuziki-studio, Property 89: pixel ratio fits the budget and stays between 0.75 and the device ratio', () => {
  /** **Validates: sharp but affordable canvas** */
  it('holds', () => {
    fc.assert(
      fc.property(arb, fc.double({ min: 100, max: 2500, noNaN: true }), fc.double({ min: 100, max: 1600, noNaN: true }), (i, w, h) => {
        const q = qualityFor(i);
        const pr = pixelRatioFor(q, w, h, i.dpr);
        expect(pr).toBeGreaterThanOrEqual(0.75);
        expect(pr).toBeLessThanOrEqual(Math.max(0.75, Math.min(i.dpr, q.maxPixelRatio)) + 1e-9);
        if (pr > 0.75 + 1e-9) expect(w * h * pr * pr).toBeLessThanOrEqual(q.pixelBudget * (1 + 1e-9));
      }),
      { numRuns: 100 },
    );
  });
  it('a typical phone gets a lower ratio on low than on high, and bad inputs are safe', () => {
    const lo = pixelRatioFor(qualityFor({ tier: 'low', dpr: 3, saver: false, slow: false }), 412, 800, 3);
    const hi = pixelRatioFor(qualityFor({ tier: 'high', dpr: 3, saver: false, slow: false }), 412, 800, 3);
    expect(lo).toBeLessThan(hi);
    expect(pixelRatioFor(qualityFor({ tier: 'mid', dpr: Number.NaN, saver: false, slow: false }), Number.NaN, -5, Number.NaN)).toBeGreaterThanOrEqual(0.75);
  });
});
