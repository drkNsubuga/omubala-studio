import { describe, it, expect, vi } from 'vitest';
import type { Target } from './instruments';
import { applyKeys, assignHandKeys, buildKeymap, keyLabel } from './keymap';

const mk = (n: number, zone: Target['zone'] = 'key'): Target[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, instrumentId: 'x', zone, label: `t${i}` }));

/** Mirrors the window handler contract used by App.svelte (task 16.3). */
function wire(keyed: Target[], onPlay: (id: string) => void, onRelease: (id: string) => void) {
  const map = buildKeymap(keyed);
  const held = new Map<string, string>();
  const isHeld = (id: string) => {
    const z = keyed.find((t) => t.id === id)?.zone;
    return z === 'hole' || z === 'pipe';
  };
  return {
    down(code: string, repeat = false) {
      const id = map.get(code);
      if (repeat || id === undefined || held.has(code)) return;
      held.set(code, id);
      onPlay(id);
    },
    up(code: string) {
      const id = held.get(code);
      if (id === undefined) return;
      held.delete(code);
      if (isHeld(id)) onRelease(id);
    },
  };
}

describe('keymap', () => {
  it('splits a small group across both hands, low to high', () => {
    const keyed = applyKeys(mk(4), assignHandKeys([mk(4).map((t) => t.id)], 1));
    expect(keyed.map((t) => t.hand)).toEqual(['left', 'left', 'right', 'right']);
    expect(keyed.map((t) => t.key)).toEqual(['Digit1', 'Digit2', 'Digit6', 'Digit7']);
  });

  it('gives surplus Targets no key and no label', () => {
    const targets = mk(45);
    const keyed = applyKeys(targets, assignHandKeys([targets.map((t) => t.id)], 1));
    const surplus = keyed.filter((t) => t.key === undefined);
    expect(surplus).toHaveLength(5);
    for (const t of surplus) {
      expect(t.hand).toBeUndefined();
      expect(keyLabel(t)).toBeUndefined();
    }
  });

  it('labels codes for display', () => {
    expect(keyLabel('KeyA')).toBe('A');
    expect(keyLabel('Digit1')).toBe('1');
    expect(keyLabel('Semicolon')).toBe(';');
  });

  it('press calls onPlay with the mapped id; release calls onRelease for held Targets only', () => {
    const targets = [...mk(2, 'pipe'), ...mk(0)].map((t) => t);
    const keyed = applyKeys(targets, assignHandKeys([targets.map((t) => t.id)], 1));
    const onPlay = vi.fn();
    const onRelease = vi.fn();
    const h = wire(keyed, onPlay, onRelease);
    h.down('Digit1');
    h.down('Digit1', true);
    h.down('Digit6');
    expect(onPlay.mock.calls).toEqual([['t0'], ['t1']]);
    h.up('Digit1');
    expect(onRelease).toHaveBeenCalledWith('t0');

    const plain = applyKeys(mk(2), assignHandKeys([['t0', 't1']], 1));
    const p = vi.fn();
    const r = vi.fn();
    const h2 = wire(plain, p, r);
    h2.down('Digit1');
    h2.up('Digit1');
    expect(p).toHaveBeenCalledWith('t0');
    expect(r).not.toHaveBeenCalled();
  });

  it('only the first three instruments receive keys', () => {
    const a = assignHandKeys([['a'], ['b'], ['c'], ['d']], 3);
    expect(a.has('d')).toBe(false);
    expect(a.has('c')).toBe(true);
  });
});
