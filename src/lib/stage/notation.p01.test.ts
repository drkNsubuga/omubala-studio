import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { noteName } from './notation';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

describe('Feature: arrange-dial-notation-i18n, Property 1: Note name is within 50 cents of the input frequency', () => {
  it('implied frequency is within 50 cents of the input', () => {
    // **Validates: Requirements 6.1, 6.8, 17.1**
    fc.assert(
      fc.property(fc.double({ min: 16, max: 8000, noNaN: true }), (f) => {
        const name = noteName(f);
        expect(name).not.toBeNull();
        const m = /^([A-G]#?)(-?\d+)$/.exec(name as string);
        expect(m).not.toBeNull();
        const midi = (Number(m![2]) + 1) * 12 + NAMES.indexOf(m![1]);
        const implied = 440 * Math.pow(2, (midi - 69) / 12);
        const cents = Math.abs(1200 * Math.log2(f / implied));
        expect(cents).toBeLessThanOrEqual(50 + 1e-6);
      }),
      { numRuns: 200 },
    );
  });
});
