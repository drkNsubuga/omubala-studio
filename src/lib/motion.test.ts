import { afterEach, describe, expect, it, vi } from 'vitest';
import { presentationFor, watchReducedMotion } from './motion';

function mockMatchMedia(initial: boolean) {
  let handler: ((e: { matches: boolean }) => void) | undefined;
  const mql = {
    matches: initial,
    addEventListener: vi.fn((_: string, h: (e: { matches: boolean }) => void) => {
      handler = h;
    }),
    removeEventListener: vi.fn(() => {
      handler = undefined;
    }),
  };
  const fn = vi.fn(() => mql);
  vi.stubGlobal('matchMedia', fn);
  return { fn, mql, fire: (matches: boolean) => handler?.({ matches }), hasHandler: () => handler !== undefined };
}

afterEach(() => vi.unstubAllGlobals());

describe('watchReducedMotion', () => {
  it.each([true, false])('reports the initial value %s at load', (initial) => {
    const m = mockMatchMedia(initial);
    const seen: boolean[] = [];
    watchReducedMotion((v) => seen.push(v));
    expect(m.fn).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
    expect(seen).toEqual([initial]);
  });

  it('reports new values on a change event and stops after unsubscribe', () => {
    const m = mockMatchMedia(false);
    const seen: boolean[] = [];
    const off = watchReducedMotion((v) => seen.push(v));
    m.fire(true);
    m.fire(false);
    expect(seen).toEqual([false, true, false]);
    off();
    expect(m.mql.removeEventListener).toHaveBeenCalled();
    expect(m.hasHandler()).toBe(false);
  });

  it('reports false when matchMedia is unavailable', () => {
    vi.stubGlobal('matchMedia', undefined);
    const seen: boolean[] = [];
    watchReducedMotion((v) => seen.push(v))();
    expect(seen).toEqual([false]);
  });
});

describe('presentationFor', () => {
  it('reduced motion gives the static colour-change presentation', () => {
    expect(presentationFor(true)).toEqual({
      mode: 'static',
      animation: false,
      glowPulse: false,
      feedback: 'colour-change',
    });
  });

  it('no preference gives the animated glow presentation', () => {
    expect(presentationFor(false)).toMatchObject({ mode: 'animated', feedback: 'glow' });
  });
});
