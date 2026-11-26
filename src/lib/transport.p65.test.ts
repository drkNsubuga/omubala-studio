import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { IDLE, transport, type TransportAction, type TransportState } from './transport';
describe('Feature: omuziki-studio, Property 65: Stop resets, and the Transport stays valid under any action sequence', () => {
  /** **Validates: Requirements 24.1, 24.4, 24.5, 24.8, 24.9, 24.10** */
  it('valid mode, finite position, stop resets, pause ignored while recording', () => {
    const act: fc.Arbitrary<TransportAction> = fc.oneof(
      fc.record({ type: fc.constant('record' as const), fromMs: fc.option(fc.integer({ min: -3000, max: 0 }), { nil: undefined }) }),
      fc.constantFrom<TransportAction>({ type: 'recordEnd' }, { type: 'play' }, { type: 'pause' }, { type: 'toggle' }, { type: 'stop' }, { type: 'ended' }),
    );
    fc.assert(
      fc.property(fc.array(act, { maxLength: 40 }), (acts) => {
        let s: TransportState = IDLE;
        let now = 0;
        for (const a of acts) {
          now += 137;
          const next = transport(s, a, now);
          expect(['idle', 'recording', 'playing', 'paused']).toContain(next.mode);
          expect(Number.isFinite(next.posMs)).toBe(true);
          if (a.type === 'stop') expect(next).toEqual({ mode: 'idle', posMs: 0, sinceMs: now });
          if (s.mode === 'recording' && (a.type === 'pause' || a.type === 'play' || a.type === 'toggle')) expect(next).toBe(s);
          s = next;
        }
      }),
      { numRuns: 100 },
    );
  });
});
