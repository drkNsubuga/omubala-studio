import { describe, it, expect } from 'vitest';
import { loopPositionLabel, latencyOffsetMs, buildLayer, quantizeInLoop, loopLengthMs, beatMs } from './looper';
import { loadLoopSet, DEFAULT_LOOP_SET } from './loop-store';
describe('looper', () => {
  it('loopPositionLabel', () => {
    expect(loopPositionLabel(0, 120, 2)).toEqual({ countIn: null, bar: 1, beat: 1 });
    expect(loopPositionLabel(2000 + 1000, 120, 2)).toEqual({ countIn: null, bar: 2, beat: 3 });
    expect(loopPositionLabel(-2000, 120, 1).countIn).toBe(4);
    expect(loopPositionLabel(-1, 120, 1).countIn).toBe(1);
    expect(loopPositionLabel(-1000, 120, 1).countIn).toBe(2);
  });
  it('latencyOffsetMs', () => {
    expect(latencyOffsetMs(undefined, undefined)).toBe(0);
    expect(latencyOffsetMs(NaN, -1)).toBe(0);
    expect(latencyOffsetMs(0.5, 0)).toBe(150);
    expect(latencyOffsetMs(0.04, 0)).toBeCloseTo(40);
  });
  it('buildLayer bounds', () => {
    const L = loopLengthMs(100, 1);
    const ev = (t: number) => [{ t, targetId: 'a', type: 'down' as const }];
    expect(buildLayer(ev(L), 100, 1, 'off').length).toBe(0);
    expect(buildLayer(ev(L - 1), 100, 1, 'off').length).toBe(2);
    expect(quantizeInLoop(L - 1, 100, 1, 16)).toBe(L - 1);
    expect(beatMs(120)).toBe(500);
  });
  it('loadLoopSet survives throwing storage', () => {
    const bad = { getItem() { throw new Error('x'); } } as unknown as Storage;
    expect(loadLoopSet(bad)).toEqual(DEFAULT_LOOP_SET);
  });
});
