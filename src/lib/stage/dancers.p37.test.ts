import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { pickClip, type ClipInfo } from './dancers';

const tableArb: fc.Arbitrary<ClipInfo[]> = fc
  .array(
    fc.record({
      role: fc.constantFrom<'step' | 'dance'>('step', 'dance'),
      intensity: fc.double({ min: 0, max: 1, noNaN: true }),
    }),
    { minLength: 2, maxLength: 5 },
  )
  .map((a) => [
    { name: 'idle', role: 'idle' as const, intensity: 0 },
    ...a.map((c, i) => ({ name: `act${i}`, role: c.role, intensity: c.intensity })),
  ]);

// Feature: omuziki-studio, Property 37: Extra dancers take a different clip when one is available
describe('Property 37', () => {
  it('rank 0 and rank 1 get different clips', () => {
    // **Validates: Requirements 15.7**
    fc.assert(
      fc.property(tableArb, fc.double({ min: 0, max: 1, noNaN: true }), (clips, energy) => {
        const g = { energy, idle: false };
        // Property 36 treats energy below the sway threshold as quiet (idle clip only), so
        // the "at least two candidates" precondition holds only above it.
        fc.pre(energy >= 0.08);
        expect(pickClip(g, clips, undefined, 0)).not.toBe(pickClip(g, clips, undefined, 1));
      }),
      { numRuns: 100 },
    );
  });
});
