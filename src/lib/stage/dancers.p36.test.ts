import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { pickClip, SWAY_ENERGY, type ClipInfo } from './dancers';

// Intensities on a 0.01 grid: sub-ulp differences would tie in floating point.
const grid = fc.integer({ min: 0, max: 100 }).map((n) => n / 100);

const clipArb: fc.Arbitrary<ClipInfo[]> = fc
  .tuple(
    fc.array(grid, { minLength: 1, maxLength: 2 }),
    fc.array(
      fc.record({
        role: fc.constantFrom<'step' | 'dance'>('step', 'dance'),
        intensity: grid,
      }),
      { minLength: 1, maxLength: 4 },
    ),
  )
  .map(([idles, active]) => [
    ...idles.map((intensity, i) => ({ name: `idle${i}`, role: 'idle' as const, intensity })),
    ...active.map((a, i) => ({ name: `act${i}`, role: a.role, intensity: a.intensity })),
  ]);

const roleOf = (clips: ClipInfo[], name: string | null) => clips.find((c) => c.name === name)?.role;

// Feature: omuziki-studio, Property 36: Clip choice tracks energy and quietness
describe('Property 36', () => {
  it('picks idle when quiet and step/dance otherwise', () => {
    // **Validates: Requirements 15.8, 15.10**
    fc.assert(
      fc.property(clipArb, fc.double({ min: 0, max: 1, noNaN: true }), fc.boolean(), (clips, energy, idle) => {
        const name = pickClip({ energy, idle }, clips, undefined, 0);
        const quiet = idle || energy < SWAY_ENERGY;
        expect(roleOf(clips, name) === 'idle').toBe(quiet);
      }),
      { numRuns: 100 },
    );
  });

  it('chosen intensity is non-decreasing as energy rises among active clips', () => {
    // **Validates: Requirements 15.8, 15.10**
    fc.assert(
      fc.property(
        clipArb,
        fc.double({ min: SWAY_ENERGY, max: 1, noNaN: true }),
        fc.double({ min: SWAY_ENERGY, max: 1, noNaN: true }),
        (clips, a, b) => {
          const [e1, e2] = a <= b ? [a, b] : [b, a];
          const i1 = clips.find((c) => c.name === pickClip({ energy: e1, idle: false }, clips))!.intensity;
          const i2 = clips.find((c) => c.name === pickClip({ energy: e2, idle: false }, clips))!.intensity;
          expect(i1).toBeLessThanOrEqual(i2);
        },
      ),
      { numRuns: 100 },
    );
  });
});
