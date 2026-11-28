import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { DIAL_ACTIONS, isDisabledFor } from './dial';

const ROT = ['rotate-left', 'rotate-right', 'ring'];

describe('Feature: arrange-dial-notation-i18n, Property 7: Dancer selection disables exactly the rotation controls', () => {
  it('isDisabledFor is true only for rotate-left, rotate-right, ring when a Dancer is selected', () => {
    // **Validates: Requirements 3.1, 3.2**
    fc.assert(
      fc.property(fc.constantFrom(...DIAL_ACTIONS, 'ring' as const), fc.boolean(), (action, isDancer) => {
        expect(isDisabledFor(action, isDancer)).toBe(isDancer && ROT.includes(action));
      }),
      { numRuns: 100 },
    );
  });
});
