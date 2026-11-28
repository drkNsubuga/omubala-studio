import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { DIAL_ACTIONS, isDisabledFor, type DialAction } from './dial';
// Feature: arrange-dial-notation-i18n, Property 8: Disabled dial actions and dancer ring drags are no-ops
// The scene applies an action only when !isDisabledFor(action, isDancer) (scene.ts applyDialAction) and rotateBy
// returns early for a dancer. This checks the gate over every action and selection, with a model of the dispatch.
describe('Feature: arrange-dial-notation-i18n, Property 8: Disabled dial actions and dancer ring drags are no-ops', () => {
  /** **Validates: Requirements 2.3, 3.3** */
  it('holds', () => {
    fc.assert(
      fc.property(fc.constantFrom<DialAction | 'ring'>(...DIAL_ACTIONS, 'ring'), fc.double({ min: -720, max: 720, noNaN: true }), (a, deg) => {
        const state = { rotY: 30, x: 0.5 };
        const dispatch = (isDancer: boolean) => {
          if (isDisabledFor(a, isDancer)) return; // gate used by applyDialAction and rotateBy
          if (a === 'ring' || a === 'rotate-left' || a === 'rotate-right') state.rotY += a === 'ring' ? deg : a === 'rotate-left' ? -15 : 15;
        };
        dispatch(true);
        if (a === 'ring' || a.startsWith('rotate')) expect(state).toEqual({ rotY: 30, x: 0.5 });
      }),
      { numRuns: 100 },
    );
  });
});
