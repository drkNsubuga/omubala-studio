import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { noteName } from './notation';

describe('Feature: arrange-dial-notation-i18n, Property 2: Note name format is sharp-spelled with an octave number', () => {
  it('is null or matches ^[A-G]#?-?\\d+$', () => {
    // **Validates: Requirements 6.2**
    fc.assert(
      fc.property(fc.double({ min: 1e-3, max: 1e5, noNaN: true }), (f) => {
        const n = noteName(f);
        if (n !== null) expect(n).toMatch(/^[A-G]#?-?\d+$/);
      }),
      { numRuns: 200 },
    );
  });
});
