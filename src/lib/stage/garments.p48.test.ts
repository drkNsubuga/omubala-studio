// Feature: omuziki-studio, Property 48: Garment spec covers shoulders to ankles with plain colours
// **Validates: Requirements 15.13**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ANKLE_FRACTION, SHOULDER_FRACTION, garmentSpec, type Sex } from './garments';

describe('Property 48: garment spec covers shoulders to ankles, with only plain or woven cloth', () => {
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
          expect(['plain', 'weave', 'stripe', 'fibre', 'fur']).toContain(p.fabric);
          for (const k of ['map', 'texture', 'pattern', 'emblem', 'text', 'symbol']) expect(k in p).toBe(false);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('male has tunic, wrap, band, trim and tail; female has bodice, skirt, trim, sash, tails and puffs', () => {
    const kinds = (s: Sex) => new Set(garmentSpec(s).parts.map((p) => p.kind));
    expect(kinds('male')).toEqual(new Set(['body', 'skirt', 'trim', 'sash', 'tail', 'sleeve', 'fringe', 'pelt']));
    expect(kinds('female')).toEqual(new Set(['body', 'skirt', 'trim', 'sash', 'tail', 'sleeve', 'shoulderPuff', 'fringe', 'pelt']));
  });
  it('the sash contrasts with the dress and cloth that should swing says so', () => {
    for (const s of ['male', 'female'] as const) {
      const parts = garmentSpec(s).parts;
      const sash = parts.find((p) => p.kind === 'sash')!;
      const skirt = parts.find((p) => p.kind === 'skirt')!;
      expect(sash.color).not.toBe(skirt.color);
      expect(skirt.swing).toBeGreaterThan(0);
      expect(parts.find((p) => p.kind === 'tail')!.swing).toBeGreaterThan(0);
    }
  });
});
