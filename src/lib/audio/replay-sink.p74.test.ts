import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { createReplaySink } from './replay-sink';
describe('Feature: omuziki-studio, Property 74: releaseAll leaves no held or lit replayed Target', () => {
  /** **Validates: Requirements 24.6, 24.8, 25.12, 23.6** */
  it('holds', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ id: fc.constantFrom('a', 'b', 'c'), down: fc.boolean(), playable: fc.boolean() }), { maxLength: 30 }),
        (ops) => {
          const lit = new Set<string>();
          const timers = new Map<object, () => void>();
          let cancelled = 0;
          let playable = true;
          const sink = createReplaySink({
            engine: { playTarget: () => (playable ? ({} as never) : null), releaseTarget: () => {}, playClick: () => {}, cancelScheduled: () => { cancelled++; } },
            nowSec: () => 0,
            setLit: (id, on) => { if (on) lit.add(id); else lit.delete(id); },
            setTimer: (fn) => { const h = {}; timers.set(h, fn); return h; },
            clearTimer: (h) => { timers.delete(h as object); },
          });
          for (const o of ops) {
            playable = o.playable;
            sink.fire({ atMs: 0, kind: o.down ? 'down' : 'up', targetId: o.id }, 0);
            if (Math.random() < 0.5) for (const [h, fn] of [...timers]) { timers.delete(h); fn(); }
          }
          sink.releaseAll();
          expect(sink.heldIds.size).toBe(0);
          expect(lit.size).toBe(0);
          expect(timers.size).toBe(0);
          expect(cancelled).toBe(1);
        },
      ),
      { numRuns: 100 },
    );
  });
});
