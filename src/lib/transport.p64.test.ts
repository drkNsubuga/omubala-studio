import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { IDLE, transport, positionAt } from './transport';
describe('Feature: omuziki-studio, Property 64: Pause keeps the position and Play resumes from it', () => {
  /** **Validates: Requirements 24.6, 24.7** */
  it('pause then play continues from the paused position', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e5 }), fc.integer({ min: 0, max: 1e5 }), fc.integer({ min: 0, max: 1e5 }), (run, gap, t0) => {
        const p = transport(IDLE, { type: 'play' }, t0);
        const paused = transport(p, { type: 'pause' }, t0 + run);
        expect(paused.mode).toBe('paused');
        expect(positionAt(paused, t0 + run + gap)).toBe(run);
        const again = transport(paused, { type: 'play' }, t0 + run + gap);
        expect(again.mode).toBe('playing');
        expect(positionAt(again, t0 + run + gap)).toBe(run);
      }),
      { numRuns: 100 },
    );
  });
});
