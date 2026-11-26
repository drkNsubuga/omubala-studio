import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { scheduleResponse, BPM_MIN, BPM_MAX, type Groove } from './groove';

describe('Feature: omuziki-studio, Property 32: Singer response never overlaps drum hits and stays in the gap', () => {
  /** **Validates: Requirements 13.5** */
  it('plan lies strictly inside (lastHitT, lastHitT + beat) for a drum groove', () => {
    fc.assert(
      fc.property(
        fc.double({ min: BPM_MIN, max: BPM_MAX, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.integer({ min: 0, max: 1_000_000 }),
        (bpm, energy, lastHitT) => {
          const g: Groove = { bpm, energy, isDrumGroove: true, idle: false };
          const plan = scheduleResponse(g, lastHitT);
          expect(plan).not.toBeNull();
          const beat = 60000 / bpm;
          expect(plan!.startT).toBeGreaterThan(lastHitT);
          expect(plan!.durMs).toBeGreaterThan(0);
          expect(plan!.startT + plan!.durMs).toBeLessThan(lastHitT + beat);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('returns null when not a drum groove or idle', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: BPM_MAX, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.boolean(),
        (bpm, energy, lastHitT, flag) => {
          expect(scheduleResponse({ bpm, energy, isDrumGroove: false, idle: flag }, lastHitT)).toBeNull();
          expect(scheduleResponse({ bpm, energy, isDrumGroove: true, idle: true }, lastHitT)).toBeNull();
        },
      ),
      { numRuns: 100 },
    );
  });
});
