import { describe, it, expect, afterEach, vi } from 'vitest';
import { isCompact, watchCompact, COMPACT_MAX_WIDTH } from './viewport';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('isCompact', () => {
  it('is true below 700 and false from 700', () => {
    expect(COMPACT_MAX_WIDTH).toBe(700);
    expect(isCompact(699)).toBe(true);
    expect(isCompact(699.9)).toBe(true);
    expect(isCompact(700)).toBe(false);
    expect(isCompact(NaN)).toBe(false);
    expect(isCompact(-5)).toBe(false);
  });
});

describe('watchCompact', () => {
  it('reports the initial value and later change events, and unsubscribes', () => {
    let listener: ((e: { matches: boolean }) => void) | null = null;
    const mql = {
      matches: true,
      addEventListener: (_: string, l: (e: { matches: boolean }) => void) => {
        listener = l;
      },
      removeEventListener: (_: string, l: (e: { matches: boolean }) => void) => {
        if (listener === l) listener = null;
      },
    };
    vi.stubGlobal('matchMedia', () => mql);
    const seen: boolean[] = [];
    const stop = watchCompact((c) => seen.push(c));
    expect(seen).toEqual([true]);
    listener!({ matches: false });
    expect(seen).toEqual([true, false]);
    stop();
    expect(listener).toBeNull();
  });

  it('reports false once when matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    const seen: boolean[] = [];
    const stop = watchCompact((c) => seen.push(c));
    stop();
    expect(seen).toEqual([false]);
  });
});
