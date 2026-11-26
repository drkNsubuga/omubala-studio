import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { assignHandKeys } from './keymap';

// Row blocks per Keyboard_Zone (design.md "Keymap (amended)").
const ROW_CODES: string[][] = [
  ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
];
const ZONES: Record<number, number[][]> = {
  1: [[0, 1, 2, 3]],
  2: [[0, 1], [2, 3]],
  3: [[0, 1], [2], [3]],
};

const groupsArb = fc
  .array(fc.integer({ min: 0, max: 45 }), { minLength: 1, maxLength: 3 })
  .map((sizes) => sizes.map((n, g) => Array.from({ length: n }, (_, i) => `g${g}-t${i}`)));

describe('Feature: omuziki-studio, Property 27: Hand key assignment covers each group with no key reused', () => {
  /** **Validates: Requirements 11.1, 11.2, 11.7, 12.4** */
  it('assigns hand+key within the zone, never reuses a key, drops only surplus', () => {
    fc.assert(
      fc.property(groupsArb, (groups) => {
        const size = groups.length;
        const out = assignHandKeys(groups, size);
        const used = new Set<string>();
        groups.forEach((ids, g) => {
          const zoneCodes = new Set(ZONES[size][g].flatMap((r) => ROW_CODES[r]));
          const capacity = zoneCodes.size;
          let assigned = 0;
          for (const id of ids) {
            const a = out.get(id);
            if (!a) continue;
            assigned++;
            expect(['left', 'right']).toContain(a.hand);
            expect(zoneCodes.has(a.code)).toBe(true);
            expect(used.has(a.code)).toBe(false);
            used.add(a.code);
          }
          expect(assigned).toBe(Math.min(ids.length, capacity));
          // Surplus is the tail: assigned Targets form a prefix.
          ids.slice(0, assigned).forEach((id) => expect(out.has(id)).toBe(true));
        });
      }),
      { numRuns: 100 },
    );
  });
});
