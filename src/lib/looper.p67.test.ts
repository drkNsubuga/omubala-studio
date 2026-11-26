import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loopLengthMs, clampBpm, clampBars, exportDurationMs, EXPORT_TAIL_MS } from './looper';
describe('Feature: omuziki-studio, Property 67: loopLengthMs follows the formula and clamps its inputs', () => {
  /** **Validates: Requirements 25.2, 25.15** */
  it('holds', () => {
    fc.assert(
      fc.property(fc.anything(), fc.anything(), (b, n) => {
        const bpm = clampBpm(b);
        const bars = clampBars(n);
        expect(bpm).toBeGreaterThanOrEqual(60);
        expect(bpm).toBeLessThanOrEqual(180);
        expect([1, 2, 4]).toContain(bars);
        expect(loopLengthMs(b as number, n as number)).toBeCloseTo((bars * 4 * 60000) / bpm, 6);
      }),
      { numRuns: 100 },
    );
    expect(exportDurationMs(120, 2, 3)).toBe(3 * 4000 + EXPORT_TAIL_MS);
  });
});
