import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { BEAT_BASE, BEAT_MAX, beatLightIntensity, beatPulse } from './fx';

// Feature: omuziki-studio, Property 44: Beat light intensity stays within bounds and is silenced by reduced motion or idle
describe('Property 44', () => {
  it('stays within [BEAT_BASE, BEAT_MAX] and equals BEAT_BASE when idle or reduced', () => {
    // **Validates: Requirements 17.10, 17.8**
    fc.assert(
      fc.property(
        fc.double({ min: -1e9, max: 1e9, noNaN: true }),
        fc.double({ min: 1, max: 400, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        fc.boolean(),
        (now, bpm, energy, idle, reduced) => {
          const v = beatLightIntensity(beatPulse(now, bpm, energy, idle, reduced));
          expect(v).toBeGreaterThanOrEqual(BEAT_BASE);
          expect(v).toBeLessThanOrEqual(BEAT_MAX);
          if (idle || reduced) expect(v).toBe(BEAT_BASE);
        },
      ),
      { numRuns: 100 },
    );
  });
});
