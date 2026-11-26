import { describe, it, expect } from 'vitest';
import {
  DEFAULT_LAYOUT,
  arrangeKeyAction,
  defaultPlacements,
  gestureDelta,
  nextSelection,
  resolvePlacements,
  type Layout,
} from './arrange';
import { layoutSlots } from './layout';

describe('arrangeKeyAction', () => {
  it('maps arrows, brackets, Tab, Escape and ignores others', () => {
    expect(arrangeKeyAction('ArrowLeft', false)).toEqual({ type: 'move', dx: -0.1, dz: 0 });
    expect(arrangeKeyAction('ArrowRight', false)).toEqual({ type: 'move', dx: 0.1, dz: 0 });
    expect(arrangeKeyAction('ArrowUp', false)).toEqual({ type: 'move', dx: 0, dz: -0.1 });
    expect(arrangeKeyAction('ArrowDown', false)).toEqual({ type: 'move', dx: 0, dz: 0.1 });
    expect(arrangeKeyAction('BracketLeft', false)).toEqual({ type: 'rotate', deg: -15 });
    expect(arrangeKeyAction('BracketRight', false)).toEqual({ type: 'rotate', deg: 15 });
    expect(arrangeKeyAction('Tab', false)).toEqual({ type: 'cycle', dir: 1 });
    expect(arrangeKeyAction('Tab', true)).toEqual({ type: 'cycle', dir: -1 });
    expect(arrangeKeyAction('Escape', false)).toEqual({ type: 'exit' });
    expect(arrangeKeyAction('KeyA', false)).toBeNull();
  });
});

describe('nextSelection', () => {
  const ids = ['drums', 'flute', 'adungu'] as const;
  it('moves and leaves at the ends', () => {
    expect(nextSelection(ids, null, 1)).toBe('drums');
    expect(nextSelection(ids, 'drums', 1)).toBe('flute');
    expect(nextSelection(ids, 'adungu', 1)).toBe('leave');
    expect(nextSelection(ids, 'drums', -1)).toBe('leave');
    expect(nextSelection(ids, 'adungu', -1)).toBe('flute');
  });
});

describe('gestureDelta', () => {
  it('gives 90 degrees for a quarter turn, scale 2 for doubled distance, 1 for zero distance', () => {
    const q = gestureDelta([{ x: 0, y: 0 }, { x: 1, y: 0 }], [{ x: 0, y: 0 }, { x: 0, y: 1 }]);
    expect(q.angleDeg).toBeCloseTo(90, 9);
    expect(q.scale).toBeCloseTo(1, 9);
    const d = gestureDelta([{ x: 0, y: 0 }, { x: 1, y: 0 }], [{ x: 0, y: 0 }, { x: 2, y: 0 }]);
    expect(d.scale).toBeCloseTo(2, 9);
    expect(d.angleDeg).toBeCloseTo(0, 9);
    const z = gestureDelta([{ x: 3, y: 3 }, { x: 3, y: 3 }], [{ x: 0, y: 0 }, { x: 2, y: 0 }]);
    expect(z.scale).toBe(1);
  });
});

describe('resolvePlacements', () => {
  it('uses a saved entry and the default slot otherwise', () => {
    const layout: Layout = { ...DEFAULT_LAYOUT, items: { drums: { x: -1.6, z: 0.5, rotY: 30 } } };
    const out = resolvePlacements(['drums', 'flute'], layout, 1.6);
    const slots = layoutSlots(2, 1.6);
    expect(out[0]).toEqual({ x: -1.6, z: 0.5, rotY: 30 });
    expect(out[1].x).toBeCloseTo(slots[1].x, 9);
    expect(out[1].z).toBeCloseTo(slots[1].z, 9);
    expect(defaultPlacements(['drums', 'flute'], 1.6)[1]).toEqual({ x: slots[1].x, z: slots[1].z, rotY: 0 });
  });
});
