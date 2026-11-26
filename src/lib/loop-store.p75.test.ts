import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseLoopSet, serialiseLoopSet } from './loop-store';
import { loopLengthMs } from './looper';
import { layerArb, bpmArb, barsArb } from './looper.arb';
import { normaliseEvents } from './take';
describe('Feature: omuziki-studio, Property 75: Loop_Set round trip', () => {
  /** **Validates: Requirements 25.17** */
  it('holds', () => {
    fc.assert(
      fc.property(bpmArb, barsArb, fc.constantFrom('off' as const, 16 as const), fc.boolean(), (bpm, bars, quantize, click) => {
        return fc.assert(
          fc.property(fc.uniqueArray(layerArb(loopLengthMs(bpm, bars)), { selector: (l) => l.id, maxLength: 8 }), (layers) => {
            const L = loopLengthMs(bpm, bars);
            const set = { bpm, bars, quantize, click, layers: layers.map((l) => ({ ...l, events: normaliseEvents(l.events, L - 1) })) };
            const once = parseLoopSet(JSON.parse(serialiseLoopSet(set)));
            expect(once).toEqual(set);
            expect(parseLoopSet(JSON.parse(serialiseLoopSet(once)))).toEqual(once);
          }),
          { numRuns: 5 },
        );
      }),
      { numRuns: 20 },
    );
  });
});
