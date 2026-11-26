import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { scheduleWindow } from './looper';
import { layerArb } from './looper.arb';
describe('Feature: omuziki-studio, Property 69: scheduleWindow returns nothing from muted Layers or before the loop start', () => {
  /** **Validates: Requirements 25.12, 25.13** */
  it('holds', () => {
    fc.assert(
      fc.property(layerArb(2400), fc.integer({ min: -5000, max: 5000 }), (l, from) => {
        expect(scheduleWindow([{ ...l, muted: true }], 2400, 0, from, from + 7000)).toEqual([]);
        const got = scheduleWindow([{ ...l, muted: false }], 2400, 0, from, from + 7000);
        expect(got.every((e) => e.atMs >= 0 && e.atMs >= from && e.atMs < from + 7000)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
