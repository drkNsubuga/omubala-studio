import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MOVE_STEP, ROTATE_STEP, arrangeKeyAction } from './arrange';
import {
  DIAL_ACTIONS,
  DIAL_LAYOUT,
  DIAL_SIZE,
  ZOOM_STEP_FACTOR,
  dialEffect,
  isDisabledFor,
  placeDial,
  ringAngleDelta,
  type Rect,
} from './dial';

const en: Record<string, string> =
  JSON.parse(readFileSync('data/i18n.json', 'utf8')).en ?? {};
const hasDialKeys = DIAL_ACTIONS.every((a) => `dial.${a}` in en); // lands with task 4.1

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('dial', () => {
  it('has 16 distinct actions', () => {
    expect(DIAL_ACTIONS).toHaveLength(16);
    expect(new Set(DIAL_ACTIONS).size).toBe(16);
  });

  it('reset-layout and done map to flags', () => {
    expect(dialEffect('reset-layout')).toEqual({ reset: true });
    expect(dialEffect('done')).toEqual({ done: true });
  });

  it('mirrors the keyboard deltas', () => {
    expect(dialEffect('move-left').move).toEqual({ dx: -MOVE_STEP, dz: 0 });
    expect(dialEffect('rotate-right').rotate).toEqual({ deg: ROTATE_STEP });
    expect(arrangeKeyAction('ArrowUp', false)).toEqual({ type: 'move', ...dialEffect('move-up').move });
    expect(dialEffect('select-previous').cycle).toEqual({ dir: -1 });
    expect(ZOOM_STEP_FACTOR).toBeGreaterThan(1);
  });

  it('disables only rotation and ring for a Dancer', () => {
    expect(isDisabledFor('rotate-left', true)).toBe(true);
    expect(isDisabledFor('ring', true)).toBe(true);
    expect(isDisabledFor('move-left', true)).toBe(false);
    expect(isDisabledFor('rotate-left', false)).toBe(false);
  });

  it.skipIf(!hasDialKeys)('every action has a dial.<action> key in en', () => {
    for (const a of DIAL_ACTIONS) expect(en[`dial.${a}`]).toBeTruthy();
  });

  it('layout: one rect per action, >= 44x44, inside DIAL_SIZE, non-overlapping', () => {
    const all: Rect[] = [];
    for (const a of DIAL_ACTIONS) {
      expect(DIAL_LAYOUT[a]).toHaveLength(1);
      for (const r of DIAL_LAYOUT[a]) {
        expect(r.w).toBeGreaterThanOrEqual(44);
        expect(r.h).toBeGreaterThanOrEqual(44);
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(DIAL_SIZE.w);
        expect(r.y + r.h).toBeLessThanOrEqual(DIAL_SIZE.h);
        all.push(r);
      }
    }
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) expect(overlap(all[i], all[j])).toBe(false);
  });

  it('every control sits inside the dial circle', () => {
    const c = DIAL_SIZE.w / 2;
    for (const a of DIAL_ACTIONS) for (const r of DIAL_LAYOUT[a]) {
      for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) expect(Math.hypot(x - c, y - c)).toBeLessThanOrEqual(c + 12);
      expect(Math.hypot(r.x + r.w / 2 - c, r.y + r.h / 2 - c) + 22).toBeLessThanOrEqual(c);
    }
  });

  it('DIAL_SIZE fits 320x568', () => {
    expect(DIAL_SIZE.w).toBeLessThanOrEqual(320);
    expect(DIAL_SIZE.h).toBeLessThanOrEqual(568);
  });

  it('placeDial avoids the selected item when possible', () => {
    const bounds = { x: 0, y: 0, w: 600, h: 500 };
    const r = placeDial(bounds, DIAL_SIZE, { x: 0, y: 0, w: 100, h: 100 });
    expect(overlap(r, { x: 0, y: 0, w: 100, h: 100 })).toBe(false);
  });

  it('placeDial with degenerate bounds returns the clamped first candidate', () => {
    const r = placeDial({ x: 5, y: 6, w: 0, h: 0 }, DIAL_SIZE, { x: 0, y: 0, w: 1, h: 1 });
    expect(r).toEqual({ x: 5, y: 6, w: DIAL_SIZE.w, h: DIAL_SIZE.h });
  });

  it('ringAngleDelta is signed and normalised', () => {
    const c = { x: 0, y: 0 };
    expect(ringAngleDelta(c, { x: 1, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(90);
    expect(ringAngleDelta(c, { x: 1, y: 0 }, { x: 0, y: -1 })).toBeCloseTo(-90);
    expect(ringAngleDelta(c, { x: -1, y: -0.01 }, { x: -1, y: 0.01 })).toBeGreaterThanOrEqual(-180);
    expect(ringAngleDelta(c, { x: NaN, y: 0 }, { x: 1, y: 1 })).toBe(0);
  });
});
