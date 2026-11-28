import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { noteName, noteLabel } from './notation';

const bad = fc.oneof(
  fc.constantFrom(NaN, Infinity, -Infinity, 0, -0),
  fc.double({ max: 0, noNaN: true }),
);

describe('Feature: arrange-dial-notation-i18n, Property 3: No note name for non-finite or non-positive frequency', () => {
  it('noteName and noteLabel are null', () => {
    // **Validates: Requirements 6.7**
    fc.assert(
      fc.property(bad, (f) => {
        expect(noteName(f)).toBeNull();
        expect(noteLabel(f)).toBeNull();
      }),
      { numRuns: 100 },
    );
  });
});
