import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { scheduleWindow, loopLengthMs } from './looper';
import { bpmArb, layerArb } from './looper.arb';
describe('Feature: omuziki-studio, Property 68: scheduleWindow returns each unmuted event exactly once per loop pass', () => {
  /** **Validates: Requirements 25.13, 25.7** */
  it('partitioned windows equal one big window and match the count', () => {
    fc.assert(
      fc.property(bpmArb, fc.array(fc.integer({ min: 1, max: 900 }), { minLength: 1, maxLength: 12 }), (bpm, steps) => {
        const L = loopLengthMs(bpm, 1);
        return fc.assert(
          fc.property(fc.array(layerArb(L), { maxLength: 3 }), (layers) => {
            const total = steps.reduce((a, b) => a + b, 0);
            const parts = [];
            let from = 0;
            for (const s of steps) {
              parts.push(...scheduleWindow(layers, L, 0, from, from + s));
              from += s;
            }
            const whole = scheduleWindow(layers, L, 0, 0, total);
            expect(parts.length).toBe(whole.length);
            expect(parts.map((p) => p.atMs).sort((a, b) => a - b)).toEqual(whole.map((p) => p.atMs));
            for (let i = 1; i < whole.length; i++) expect(whole[i].atMs).toBeGreaterThanOrEqual(whole[i - 1].atMs);
          }),
          { numRuns: 5 },
        );
      }),
      { numRuns: 20 },
    );
  });
  it('one full pass has every unmuted event once', () => {
    fc.assert(
      fc.property(layerArb(2400), (l) => {
        const got = scheduleWindow([{ ...l, muted: false }], 2400, 0, 0, 2400);
        expect(got.length).toBe(l.events.length);
      }),
      { numRuns: 100 },
    );
  });
});
