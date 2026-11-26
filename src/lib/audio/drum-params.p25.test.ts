import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { validateDrumParams } from './drum-params';

const good = {
  drumId: 'drum-x',
  status: 'TBC',
  fundamentalHz: 100,
  partials: [
    { ratio: 1, amp: 1, decaySec: 0.4 },
    { ratio: 1.59, amp: 0.5, decaySec: 0.3 },
  ],
  zoneSlope: { centre: -0.4, edge: 0.1 },
};

const badNum = fc.constantFrom(0, -1, NaN, Infinity, -Infinity);

describe('Feature: omuziki-studio, Property 25: Invalid Synthesis_Parameters entries are rejected, never thrown', () => {
  /** **Validates: Requirements 10.9** */
  it('valid entries are accepted', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            ratio: fc.double({ min: 0.1, max: 8, noNaN: true }),
            amp: fc.double({ min: 0, max: 1, noNaN: true }),
            decaySec: fc.double({ min: 0.01, max: 3, noNaN: true }),
          }),
          { minLength: 1, maxLength: 8 },
        ),
        fc.double({ min: 20, max: 800, noNaN: true }),
        (partials, fundamentalHz) => {
          const r = validateDrumParams({ ...good, partials, fundamentalHz });
          expect(r.ok).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('malformed entries are rejected with the drum id and never throw', () => {
    const mutations: fc.Arbitrary<unknown> = fc.oneof(
      fc.constant({ ...good, partials: undefined }),
      fc.constant({ ...good, partials: [] }),
      badNum.map((n) => ({ ...good, partials: [{ ratio: n, amp: 1, decaySec: 0.3 }] })),
      badNum.map((n) => ({ ...good, partials: [{ ratio: 1, amp: 1, decaySec: n }] })),
      fc.constantFrom(NaN, Infinity, -Infinity).map((n) => ({
        ...good,
        partials: [{ ratio: 1, amp: n, decaySec: 0.3 }],
      })),
      badNum.map((n) => ({ ...good, fundamentalHz: n })),
      fc.constantFrom(NaN, Infinity).map((n) => ({ ...good, zoneSlope: { centre: n, edge: 0.1 } })),
      fc.constantFrom(NaN, Infinity).map((n) => ({ ...good, zoneSlope: { centre: -0.1, edge: n } })),
    );
    fc.assert(
      fc.property(mutations, (entry) => {
        const r = validateDrumParams(entry);
        expect(r.ok).toBe(false);
        if (!r.ok) expect(r.drumId).toBe('drum-x');
      }),
      { numRuns: 100 },
    );
  });

  it('never throws on arbitrary input', () => {
    fc.assert(
      fc.property(fc.anything(), (v) => {
        expect(() => validateDrumParams(v)).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });
});
