import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildLayer, loopLengthMs } from './looper';
import { pairNotes } from './take';
import { noteEvents } from './take.arb';
import { bpmArb, barsArb } from './looper.arb';
describe('Feature: omuziki-studio, Property 72: A recorded Layer events lie inside the loop, ordered and paired', () => {
  /** **Validates: Requirements 25.8, 25.9, 25.6** */
  it('holds', () => {
    fc.assert(
      fc.property(noteEvents, bpmArb, barsArb, fc.constantFrom('off' as const, 16 as const), (raw, bpm, bars, div) => {
        const L = loopLengthMs(bpm, bars);
        const out = buildLayer(raw, bpm, bars, div);
        for (let i = 0; i < out.length; i++) {
          expect(out[i].t).toBeGreaterThanOrEqual(0);
          expect(out[i].t).toBeLessThan(L);
          if (i) expect(out[i].t).toBeGreaterThanOrEqual(out[i - 1].t);
        }
        expect(pairNotes(out).every((p) => p.upT !== null)).toBe(true);
        expect(out.length).toBeLessThanOrEqual(1000);
      }),
      { numRuns: 100 },
    );
  });
});

