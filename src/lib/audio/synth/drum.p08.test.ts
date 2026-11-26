import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { modeGains, MAX_PARTIALS, type DrumParams } from '../drum-params';

const partialArb = fc.record({
  ratio: fc.double({ min: 0.5, max: 6, noNaN: true }),
  amp: fc.double({ min: 0.05, max: 1, noNaN: true }),
  decaySec: fc.double({ min: 0.05, max: 2, noNaN: true }),
});

const paramsArb: fc.Arbitrary<DrumParams> = fc
  .record({
    fundamentalHz: fc.double({ min: 40, max: 600, noNaN: true }),
    partials: fc.array(partialArb, { minLength: 2, maxLength: MAX_PARTIALS }),
    centre: fc.double({ min: -1, max: 0.2, noNaN: true }),
    gap: fc.double({ min: 0.05, max: 1, noNaN: true }),
  })
  .map(({ fundamentalHz, partials, centre, gap }) => ({
    drumId: 'drum-test',
    status: 'TBC' as const,
    fundamentalHz,
    partials,
    zoneSlope: { centre, edge: centre + gap },
  }));

describe('Feature: omuziki-studio, Property 8: Centre and edge produce different mode weightings', () => {
  /** **Validates: Requirements 3.3, 10.2, 10.3** */
  it('centre and edge gains differ, and centre favours the lowest mode at least as much', () => {
    fc.assert(
      fc.property(paramsArb, (params) => {
        const c = modeGains(params, 'centre');
        const e = modeGains(params, 'edge');
        expect(c.length).toBe(e.length);
        expect(c.some((g, i) => g !== e[i])).toBe(true);
        const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
        expect(c[0] / sum(c)).toBeGreaterThanOrEqual(e[0] / sum(e));
      }),
      { numRuns: 100 },
    );
  });
});
