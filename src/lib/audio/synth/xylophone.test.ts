import { describe, it, expect } from 'vitest';
import { xyloDecaySec } from './xylophone';
describe('xylophone decay', () => {
  it('is short, bounded, and shorter for higher bars', () => {
    for (const f of [60, 130, 262, 523, 1046, 4000, NaN, -1, 0]) {
      const d = xyloDecaySec(f);
      expect(d).toBeGreaterThanOrEqual(0.1);
      expect(d).toBeLessThanOrEqual(0.42);
    }
    expect(xyloDecaySec(1046)).toBeLessThan(xyloDecaySec(262));
    expect(xyloDecaySec(130)).toBeGreaterThan(xyloDecaySec(262));
  });
});
