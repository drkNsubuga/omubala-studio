import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Target } from './instruments';
import {
  applyKeys,
  assignHandKeys,
  buildKeymap,
  findKeymapCollisions,
  KeymapCollisionError,
} from './keymap';

const zoneArb = fc.constantFrom<Target['zone']>('centre', 'edge', 'key', 'hole', 'string', 'tine', 'pipe');

/** Keyless Targets in 1..3 instrument groups, then keyed via applyKeys. */
const keyedTargetsArb = fc
  .array(fc.integer({ min: 0, max: 50 }), { minLength: 1, maxLength: 3 })
  .chain((sizes) =>
    fc.array(zoneArb, { minLength: sizes.length, maxLength: sizes.length }).map((zones) => {
      const groups = sizes.map((n, g) => Array.from({ length: n }, (_, i) => `i${g}-t${i}`));
      const targets: Target[] = groups.flatMap((ids, g) =>
        ids.map((id) => ({ id, instrumentId: `inst${g}`, zone: zones[g], label: id })),
      );
      return applyKeys(targets, assignHandKeys(groups, sizes.length));
    }),
  );

describe('Feature: omuziki-studio, Property 19: Keymap covers every keyed Target with no collisions (amended)', () => {
  /** **Validates: Requirements 7.3, 11.7** */
  it('one entry per keyed Target, none for keyless Targets, no collisions', () => {
    fc.assert(
      fc.property(keyedTargetsArb, (targets) => {
        const keyed = targets.filter((t) => t.key !== undefined);
        const map = buildKeymap(targets);
        expect(map.size).toBe(keyed.length);
        for (const t of keyed) expect(map.get(t.key!)).toBe(t.id);
        for (const t of targets.filter((x) => x.key === undefined)) {
          expect([...map.values()]).not.toContain(t.id);
        }
        expect(findKeymapCollisions(targets)).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  /** **Validates: Requirements 7.3, 11.7** */
  it('throws KeymapCollisionError (never drops a Target) when a key is shared', () => {
    fc.assert(
      fc.property(
        keyedTargetsArb.filter((t) => t.some((x) => x.key !== undefined)),
        fc.nat(),
        (targets, n) => {
          const keyed = targets.filter((t) => t.key !== undefined);
          const dup = keyed[n % keyed.length];
          const all = [...targets, { ...dup, id: 'clash-id' }];
          expect(() => buildKeymap(all)).toThrow(KeymapCollisionError);
          const found = findKeymapCollisions(all);
          expect(found.map((c) => c.key)).toEqual([dup.key]);
          expect(found[0].targetIds).toContain(dup.id);
          expect(found[0].targetIds).toContain('clash-id');
        },
      ),
      { numRuns: 100 },
    );
  });
});
