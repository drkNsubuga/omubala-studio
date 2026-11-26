import { describe, it, expect } from 'vitest';
import { loadTargets, tunings } from './instruments';
import { targetsForPicker } from './picker';
import { applyKeys, assignHandKeys, buildKeymap } from './keymap';
import { textureByName } from './stage/textures';

describe('lesson keys and skins', () => {
  it('a lesson keymap only reaches targets of the lesson instrument', () => {
    const { targets } = loadTargets(tunings);
    const ids = targetsForPicker(targets, 'flute').map((t) => t.id);
    const keyed = applyKeys(targets, assignHandKeys([ids], 1));
    const map = buildKeymap(keyed);
    expect(map.size).toBeGreaterThan(0);
    for (const id of map.values()) expect(ids).toContain(id);
  });
  it('new skin textures resolve without a DOM (flat-colour fallback)', () => {
    for (const n of ['cowhide', 'reptile', 'banana', 'hardwood'] as const) {
      expect(() => textureByName(n)).not.toThrow();
    }
  });
});
