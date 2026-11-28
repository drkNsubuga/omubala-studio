import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { arrangeKeyAction } from './arrange';
import { dialEffect, type DialAction } from './dial';

const CASES: { action: DialAction; code: string; shift: boolean }[] = [
  { action: 'move-left', code: 'ArrowLeft', shift: false },
  { action: 'move-right', code: 'ArrowRight', shift: false },
  { action: 'move-up', code: 'ArrowUp', shift: false },
  { action: 'move-down', code: 'ArrowDown', shift: false },
  { action: 'rotate-left', code: 'BracketLeft', shift: false },
  { action: 'rotate-right', code: 'BracketRight', shift: false },
  { action: 'select-next', code: 'Tab', shift: false },
  { action: 'select-previous', code: 'Tab', shift: true },
];

describe('Feature: arrange-dial-notation-i18n, Property 5: Dial action effects match the keyboard mapping exactly', () => {
  it('dialEffect equals arrangeKeyAction for every keyboard-equivalent action', () => {
    // **Validates: Requirements 1.4, 1.5, 1.8, 1.11**
    fc.assert(
      fc.property(fc.constantFrom(...CASES), ({ action, code, shift }) => {
        const k = arrangeKeyAction(code, shift);
        const e = dialEffect(action);
        expect(k).not.toBeNull();
        if (k!.type === 'move') expect(e.move).toEqual({ dx: k!.dx, dz: k!.dz });
        else if (k!.type === 'rotate') expect(e.rotate).toEqual({ deg: k!.deg });
        else if (k!.type === 'cycle') expect(e.cycle).toEqual({ dir: k!.dir });
        else throw new Error('unexpected key action');
      }),
      { numRuns: 100 },
    );
  });
});
