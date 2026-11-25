import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import type { Target } from './instruments';
import { buildKeymap, findKeymapCollisions, KeymapCollisionError } from './keymap';

const zoneArb = fc.constantFrom('centre', 'edge', 'key', 'hole', 'string', 'tine', 'pipe' as const);

/** Targets with distinct ids and distinct keys. */
const distinctTargetsArb = fc
  .uniqueArray(fc.string({ minLength: 1, maxLength: 3 }), { maxLength: 30 })
  .chain((keys) =>
    fc.tuple(...keys.map((k) => fc.tuple(fc.constant(k), zoneArb))).map((pairs) =>
      pairs.map(
        ([key, zone], i): Target => ({
          id: `t-${i}`,
          instrumentId: 'inst',
          zone: zone as Target['zone'],
          label: `Target ${i}`,
          key,
        }),
      ),
    ),
  );

describe('Feature: omuziki-studio, Property 19: Keymap covers every Target with no collisions', () => {
  /** **Validates: Requirements 7.3** */
  it('maps each distinct key to its Target id, one entry per Target', () => {
    fc.assert(
      fc.property(distinctTargetsArb, (targets) => {
        const map = buildKeymap(targets);
        expect(map.size).toBe(targets.length);
        for (const t of targets) expect(map.get(t.key)).toBe(t.id);
        expect(findKeymapCollisions(targets)).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });

  /** **Validates: Requirements 7.3** */
  it('throws KeymapCollisionError (never drops a Target) when a key is shared', () => {
    fc.assert(
      fc.property(distinctTargetsArb.filter((t) => t.length > 0), fc.nat(), (targets, n) => {
        const dup = targets[n % targets.length];
        const clash: Target = { ...dup, id: 'clash-id' };
        const all = [...targets, clash];
        expect(() => buildKeymap(all)).toThrow(KeymapCollisionError);
        const found = findKeymapCollisions(all);
        expect(found.map((c) => c.key)).toEqual([dup.key]);
        expect(found[0].targetIds).toContain(dup.id);
        expect(found[0].targetIds).toContain('clash-id');
      }),
      { numRuns: 100 },
    );
  });
});
