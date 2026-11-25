import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { MAX_VOICES, VoicePool, type Voice } from './voice-pool';

describe('Feature: omuziki-studio, Property 2: Simultaneous touches each get a voice', () => {
  /** **Validates: Requirements 1.3** */
  it('n distinct ids triggered in the same tick yield exactly n voices', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: MAX_VOICES }),
        (ids) => {
          const pool = new VoicePool();
          for (const id of ids) {
            pool.trigger(id, (): Voice => ({ id, startedAt: 1, stop() {} }));
          }
          expect(pool.activeVoices).toHaveLength(ids.length);
          expect(pool.activeVoices.map((v) => v.id).sort()).toEqual([...ids].sort());
        },
      ),
      { numRuns: 100 },
    );
  });
});
