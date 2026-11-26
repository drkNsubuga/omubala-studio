// Feature: omuziki-studio, Property 48: Garment spec covers shoulders to ankles with plain colours
// **Validates: Requirements 15.13**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ANKLE_FRACTION, SHOULDER_FRACTION, garmentSpec, type Sex } from './garments';

describe('Property 48: garment spec covers shoulders to ankles with plain colours', () => {
  it('covers the vertical extent without gaps and uses plain positive dimensions', () => {
    fc.assert(
      fc.property(fc.constantFrom<Sex>('male', 'female'), (sex) => {
        const spec = garmentSpec(sex);
        expect(spec.status).toBe('TBC');
        expect(spec.top).toBeGreaterThanOrEqual(SHOULDER_FRACTION);
        expect(spec.bottom).toBeLessThanOrEqual(ANKLE_FRACTION);

        const ranges = spec.parts
          .filter((p) => p.profile)
          .map((p) => {
            const ys = p.profile!.map((q) => q.y);
            return [Math.min(...ys), Math.max(...ys)] as const;
          })
          .sort((a, b) => a[0] - b[0]);
        expect(ranges[0][0]).toBeLessThanOrEqual(ANKLE_FRACTION);
        let reach = ranges[0][1];
        for (const [lo, hi] of ranges.slice(1)) {
          expect(lo).toBeLessThanOrEqual(reach); // no gap
          reach = Math.max(reach, hi);
        }
        expect(reach).toBeGreaterThanOrEqual(SHOULDER_FRACTION);

        for (const p of spec.parts) {
          expect(Number.isFinite(p.color)).toBe(true);
          for (const q of p.profile ?? []) expect(q.r).toBeGreaterThan(0);
          if (p.radius !== undefined) expect(p.radius).toBeGreaterThan(0);
          if (p.length !== undefined) expect(p.length).toBeGreaterThan(0);
          for (const k of ['map', 'texture', 'pattern', 'emblem', 'text']) expect(k in p).toBe(false);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('male has a robe with sleeves, female has skirt, puffs and sash', () => {
    const kinds = (s: Sex) => new Set(garmentSpec(s).parts.map((p) => p.kind));
    expect(kinds('male')).toEqual(new Set(['body', 'skirt', 'sleeve']));
    expect(kinds('female')).toEqual(new Set(['body', 'skirt', 'sleeve', 'shoulderPuff', 'sash']));
  });
});
