import { describe, it, expect } from 'vitest';
import {
  RIPPLE_MS,
  SPARK_LIFE_MS,
  MAX_SPARKS,
  rippleFrame,
  spawnSparks,
  stepSparks,
  sparkAlpha,
  shouldRenderFrame,
  isSlow,
  beatPulse,
} from './fx';

describe('fx', () => {
  it('rippleFrame runs from scale 1, alpha 1 to scale 2.2, alpha 0', () => {
    expect(rippleFrame(0)).toEqual({ scale: 1, alpha: 1 });
    const end = rippleFrame(RIPPLE_MS);
    expect(end.scale).toBeCloseTo(2.2, 10);
    expect(end.alpha).toBe(0);
  });

  it('spawnSparks is deterministic per seed and adds none under reduced motion', () => {
    const a = spawnSparks([], [0, 1, 0], 12, 7, false);
    expect(spawnSparks([], [0, 1, 0], 12, 7, false)).toEqual(a);
    expect(a).toHaveLength(12);
    expect(new Set(a.map((s) => Math.round(s.hue))).size).toBeGreaterThan(1);
    expect(spawnSparks([], [0, 1, 0], 12, 7, true)).toHaveLength(0);
  });

  it('caps the total and drops the oldest', () => {
    const first = spawnSparks([], [0, 0, 0], MAX_SPARKS, 1, false);
    const aged = stepSparks(first, 100);
    const more = spawnSparks(aged, [0, 0, 0], 5, 2, false);
    expect(more).toHaveLength(MAX_SPARKS);
    expect(more.slice(-5).every((s) => s.ageMs === 0)).toBe(true);
  });

  it('sparks burst up then fall, fade out and expire', () => {
    let s = spawnSparks([], [0, 0, 0], 1, 3, false);
    const y0 = s[0].y;
    s = stepSparks(s, 100);
    expect(s[0].y).toBeGreaterThan(y0);
    expect(sparkAlpha(0)).toBe(1);
    expect(sparkAlpha(SPARK_LIFE_MS)).toBe(0);
    expect(stepSparks(s, SPARK_LIFE_MS)).toHaveLength(0);
  });

  it('beatPulse thumps on the beat and decays', () => {
    expect(beatPulse(0, 120, 1, false, false)).toBe(1);
    expect(beatPulse(400, 120, 1, false, false)).toBeLessThan(0.1);
    expect(beatPulse(0, 0, 1, false, false)).toBe(0);
  });

  it('shouldRenderFrame is true for null and respects the jitter allowance', () => {
    expect(shouldRenderFrame(100, null, 60)).toBe(true);
    expect(shouldRenderFrame(1000 / 60 - 2, 0, 60)).toBe(true);
    expect(shouldRenderFrame(1000 / 60 - 3, 0, 60)).toBe(false);
    expect(shouldRenderFrame(20, 0, 30)).toBe(false);
  });

  it('isSlow flips only above 24 ms', () => {
    expect(isSlow(24)).toBe(false);
    expect(isSlow(24.01)).toBe(true);
  });
});
