import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { VoicePool, MAX_VOICES, SINGER_BUDGET, type Voice } from './voice-pool';

function fakeVoice(id: string, startedAt: number): Voice {
  return { id, startedAt, stop() {} };
}

describe('Feature: omuziki-studio, Property 33: A capped voice pool never exceeds its own max', () => {
  /** **Validates: Requirements 13.8, 3.4, 12.5** */
  it('never has more than max active voices after any trigger', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 20 }), fc.integer({ min: 1, max: 40 }), (max, extra) => {
        const pool = new VoicePool(max);
        const n = max + extra;
        for (let i = 0; i < n; i++) {
          pool.trigger(`v${i}`, () => fakeVoice(`v${i}`, i));
          expect(pool.activeVoices.length).toBeLessThanOrEqual(max);
        }
        expect(pool.activeVoices).toHaveLength(max);
      }),
      { numRuns: 100 },
    );
  });

  it('holds for the singer budget and the default main limit', () => {
    expect(SINGER_BUDGET).toBe(2);
    for (const [pool, cap] of [
      [new VoicePool(SINGER_BUDGET), SINGER_BUDGET],
      [new VoicePool(), MAX_VOICES],
    ] as const) {
      for (let i = 0; i < cap + 5; i++) pool.trigger(`v${i}`, () => fakeVoice(`v${i}`, i));
      expect(pool.activeVoices).toHaveLength(cap);
    }
  });
});
