import { describe, it, expect } from 'vitest';
import {
  fitCameraToBox,
  platformFor,
  hitAreaPx,
  dancerGapForAspect,
  dancerExtentPoints,
  HEAD_MARGIN,
  GAP_MIN,
  GAP_MAX,
  type Box,
} from './frame';
import { DANCER_RADIUS, DEFAULT_CHARACTER_HEIGHT, WALK_RADIUS } from './stage-dims';

const box: Box = { min: [-1.5, 0, -0.5], max: [1.5, 1, 0.5] };

describe('dancerExtentPoints', () => {
  it('returns 8 points for one home: 4 floor and 4 head corners at +-(WALK_RADIUS + DANCER_RADIUS)', () => {
    const r = WALK_RADIUS + DANCER_RADIUS;
    const hy = DEFAULT_CHARACTER_HEIGHT + HEAD_MARGIN;
    expect(DEFAULT_CHARACTER_HEIGHT).toBe(1.72);
    expect(HEAD_MARGIN).toBe(0.15);
    const pts = dancerExtentPoints([[0, 0, 0]]);
    expect(pts).toHaveLength(8);
    expect(pts.filter((q) => q[1] === 0)).toHaveLength(4);
    expect(pts.filter((q) => q[1] === hy)).toHaveLength(4);
    for (const q of pts) {
      expect(Math.abs(q[0])).toBe(r);
      expect(Math.abs(q[2])).toBe(r);
    }
  });
});

describe('platformFor', () => {
  it('grows by at most 0.3 on every side and has y -0.12..0', () => {
    for (const margin of [0, 0.25, 1]) {
      const p = platformFor(box, margin);
      const m = Math.min(0.3, margin);
      expect(p.min[0]).toBeCloseTo(box.min[0] - m);
      expect(p.max[0]).toBeCloseTo(box.max[0] + m);
      expect(p.max[2]).toBeCloseTo(box.max[2] + m);
      expect(box.min[0] - p.min[0]).toBeLessThanOrEqual(0.3 + 1e-9);
      expect(p.min[1]).toBe(-0.12);
      expect(p.max[1]).toBe(0);
    }
  });

  it('grows towards the back by backExtent', () => {
    const a = platformFor(box, 0.25, 0);
    const b = platformFor(box, 0.25, 1.5);
    expect(a.min[2] - b.min[2]).toBeCloseTo(1.5);
    expect(b.max[2]).toBe(a.max[2]);
  });
});

describe('fitCameraToBox', () => {
  it('is width limited in portrait and height limited in wide aspect', () => {
    expect(fitCameraToBox(box, 0.5).limitedBy).toBe('width');
    expect(fitCameraToBox(box, 6).limitedBy).toBe('height');
  });
});

describe('hitAreaPx', () => {
  it('equals the pitch when a dense pitch is below 44 px', () => {
    expect(hitAreaPx(10, 15)).toBe(15);
  });
  it('raises small targets to 44 px when there is room', () => {
    expect(hitAreaPx(10, 100)).toBe(44);
  });
});

describe('dancerGapForAspect', () => {
  it('returns GAP_MAX at aspect 0.4 and GAP_MIN at aspect 3.0', () => {
    expect(dancerGapForAspect(0.4)).toBe(GAP_MAX);
    expect(dancerGapForAspect(3.0)).toBe(GAP_MIN);
  });
  it('returns a value inside the range at aspect 1.0', () => {
    const g = dancerGapForAspect(1.0);
    expect(g).toBeGreaterThan(GAP_MIN);
    expect(g).toBeLessThan(GAP_MAX);
  });
  it('falls back to the aspect 1 value for NaN, Infinity, 0 and -1', () => {
    for (const a of [NaN, Infinity, 0, -1]) {
      expect(dancerGapForAspect(a)).toBe(dancerGapForAspect(1));
    }
  });
});
