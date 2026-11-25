import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { EVICT_RELEASE_MS, MAX_VOICES, VoicePool, type Voice } from './voice-pool';

describe('Feature: omuziki-studio, Property 9: Voice pool never exceeds the max, and evicts the oldest', () => {
  /** **Validates: Requirements 3.4** */
  it('caps at MAX_VOICES and evicts the smallest startedAt', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: MAX_VOICES + 1, maxLength: 60 }),
        (starts) => {
          const pool = new VoicePool();
          const stopped: { voice: Voice; releaseMs?: number }[] = [];
          starts.forEach((startedAt, i) => {
            const before = [...pool.activeVoices];
            const minStart = Math.min(...before.map((v) => v.startedAt));
            const n = stopped.length;
            const id = `t${i}`;
            pool.trigger(id, () => {
              const voice: Voice = {
                id,
                startedAt,
                stop(releaseMs) {
                  stopped.push({ voice, releaseMs });
                },
              };
              return voice;
            });
            expect(pool.activeVoices.length).toBeLessThanOrEqual(MAX_VOICES);
            if (before.length >= MAX_VOICES) {
              expect(stopped.length).toBe(n + 1);
              const ev = stopped[n];
              expect(ev.voice.startedAt).toBe(minStart);
              expect(ev.releaseMs).toBe(EVICT_RELEASE_MS);
              expect(pool.activeVoices).not.toContain(ev.voice);
            } else {
              expect(stopped.length).toBe(n);
            }
          });
        },
      ),
      { numRuns: 100 },
    );
  });
});
