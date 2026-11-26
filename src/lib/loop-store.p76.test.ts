import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { parseLoopSet } from './loop-store';
import { MAX_LAYERS, MAX_LAYER_EVENTS, loopLengthMs } from './looper';
describe('Feature: omuziki-studio, Property 76: parseLoopSet never throws and returns a valid set', () => {
  /** **Validates: Requirements 25.17, 25.18** */
  it('holds', () => {
    fc.assert(
      fc.property(fc.anything(), (raw) => {
        const s = parseLoopSet(raw);
        expect(s.bpm).toBeGreaterThanOrEqual(60);
        expect(s.bpm).toBeLessThanOrEqual(180);
        expect([1, 2, 4]).toContain(s.bars);
        expect(s.layers.length).toBeLessThanOrEqual(MAX_LAYERS);
        expect(new Set(s.layers.map((l) => l.id)).size).toBe(s.layers.length);
        for (const l of s.layers) {
          expect(l.events.length).toBeLessThanOrEqual(MAX_LAYER_EVENTS);
          expect(l.events.every((e) => e.t >= 0 && e.t < loopLengthMs(s.bpm, s.bars))).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
    expect(parseLoopSet({ bpm: 'x', layers: [{ id: 1, muted: false, events: [{ t: -1, targetId: 'a', type: 'down' }] }, { id: 1, muted: true, events: [] }] }).layers.length).toBe(1);
  });
});
