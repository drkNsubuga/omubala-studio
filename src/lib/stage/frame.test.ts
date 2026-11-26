import { describe, it, expect } from 'vitest';
import { fitCameraToBox, platformFor, hitAreaPx, type Box } from './frame';

const box: Box = { min: [-1.5, 0, -0.5], max: [1.5, 1, 0.5] };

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
    expect(fitCameraToBox(box, 3).limitedBy).toBe('height');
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
