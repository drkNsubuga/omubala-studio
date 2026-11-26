import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { beginDraft, recordEvent, finishDraft, pairNotes } from './take';
import { noteEvents } from './take.arb';
describe('Feature: omuziki-studio, Property 61: A finished draft has ordered, paired events and no stuck note', () => {
  /** **Validates: Requirements 23.1, 23.2, 23.3** */
  it('events are ordered and every down has an up', () => {
    fc.assert(
      fc.property(noteEvents, fc.integer({ min: 0, max: 1000 }), (raw, tail) => {
        let d = beginDraft(1000);
        const sorted = [...raw].sort((a, b) => a.t - b.t);
        for (const e of sorted) d = recordEvent(d, 1000 + Math.max(0, e.t), e.targetId, e.type);
        const take = finishDraft(d, 1000 + 3000 + tail, 1);
        for (let i = 1; i < take.events.length; i++) expect(take.events[i].t).toBeGreaterThanOrEqual(take.events[i - 1].t);
        expect(pairNotes(take.events).every((p) => p.upT !== null)).toBe(true);
        expect(take.events.every((e) => e.t >= 0 && e.t <= take.durationMs)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });
});
