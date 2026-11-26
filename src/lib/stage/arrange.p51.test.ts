import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { MIN_GAP, footprintHalf, separate, type Placement } from './arrange';

const placement = fc.record({
  x: fc.double({ min: -10, max: 10, noNaN: true }),
  z: fc.double({ min: -10, max: 10, noNaN: true }),
  rotY: fc.double({ min: -180, max: 180, noNaN: true }),
});
const items = fc.array(placement, { minLength: 1, maxLength: 3 });

function separated(r: readonly Placement[]): boolean {
  for (let i = 0; i < r.length; i++) {
    for (let j = i + 1; j < r.length; j++) {
      const a = footprintHalf(r[i].rotY);
      const b = footprintHalf(r[j].rotY);
      if (
        !(Math.abs(r[i].x - r[j].x) >= a.hx + b.hx + MIN_GAP ||
          Math.abs(r[i].z - r[j].z) >= a.hz + b.hz + MIN_GAP)
      ) return false;
    }
  }
  return true;
}

// Feature: omuziki-studio, Property 51: separate is idempotent and leaves separated input alone
describe('Property 51', () => {
  it('is idempotent', () => {
    // **Validates: Requirements 22.4**
    fc.assert(
      fc.property(items, (input) => {
        const once = separate(input);
        expect(separate(once)).toEqual(once);
      }),
      { numRuns: 100 },
    );
  });

  it('leaves separated input unchanged', () => {
    // **Validates: Requirements 22.4**
    fc.assert(
      fc.property(items, (input) => {
        fc.pre(separated(input));
        expect(separate(input)).toEqual(input);
      }),
      { numRuns: 100 },
    );
  });
});
