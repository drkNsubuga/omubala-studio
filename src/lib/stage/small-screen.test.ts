import { describe, expect, it } from 'vitest';
import { ZOOM_MAX, ZOOM_MIN } from './arrange';
import { hitAreasOverlap, isSmallScreen, MIN_TOUCH_PX, zoomToReach } from './small-screen';

describe('small-screen', () => {
  it('isSmallScreen bounds are inclusive', () => {
    expect(isSmallScreen(320)).toBe(true);
    expect(isSmallScreen(700)).toBe(true);
    expect(isSmallScreen(319)).toBe(false);
    expect(isSmallScreen(701)).toBe(false);
    expect(isSmallScreen(NaN)).toBe(false);
  });

  it('a target already at 44 px needs no zoom', () => {
    expect(MIN_TOUCH_PX).toBe(44);
    expect(zoomToReach(44, 1)).toEqual({ zoom: 1, reachable: true });
  });

  it('smaller targets reduce zoom (camera closer)', () => {
    const r = zoomToReach(33, 1.2);
    expect(r.zoom).toBeCloseTo(0.9);
    expect(r.reachable).toBe(true);
  });

  it('clamps to ZOOM_MIN and reports unreachable', () => {
    expect(zoomToReach(10, 1)).toEqual({ zoom: ZOOM_MIN, reachable: false });
    const r = zoomToReach(30, 5);
    expect(r.zoom).toBeLessThanOrEqual(ZOOM_MAX);
    expect(r.zoom).toBeGreaterThanOrEqual(ZOOM_MIN);
  });

  it('never throws on non-finite input', () => {
    for (const v of [NaN, Infinity, -Infinity, 0, -5]) {
      const r = zoomToReach(v, v);
      expect(Number.isFinite(r.zoom)).toBe(true);
    }
  });

  it('hitAreasOverlap detects overlap, ignores touching edges', () => {
    expect(hitAreasOverlap([{ x: 0, y: 0, w: 44, h: 44 }, { x: 44, y: 0, w: 44, h: 44 }])).toBe(false);
    expect(hitAreasOverlap([{ x: 0, y: 0, w: 44, h: 44 }, { x: 43, y: 0, w: 44, h: 44 }])).toBe(true);
    expect(hitAreasOverlap([])).toBe(false);
  });
});
