import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { VoicePool, type Voice } from './voice-pool';

function fakeVoice(id: string, startedAt = 0): Voice {
  return { id, startedAt, stop() {} };
}

describe('Feature: omuziki-studio, Property 1: Tap produces a matching voice', () => {
  /** **Validates: Requirements 1.2** */
  it('adds exactly one active voice whose id equals the target id', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }), (id) => {
        const pool = new VoicePool();
        const v = pool.trigger(id, () => fakeVoice('other'));
        expect(pool.activeVoices).toHaveLength(1);
        expect(pool.activeVoices[0]).toBe(v);
        expect(pool.activeVoices[0].id).toBe(id);
      }),
      { numRuns: 100 },
    );
  });
});
