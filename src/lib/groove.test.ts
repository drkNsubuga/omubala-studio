import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine, SINGERS_DEFAULT, planResponseTimer } from './audio/engine';
import { drumParams } from './audio/drum-params';
import type { Target } from './instruments';

/** Callable recursive stand-in for any AudioNode/AudioParam; records connect() targets. */
function fakeNode(log: { from: unknown; to: unknown }[], tag: string): any {
  const store = new Map<PropertyKey, unknown>();
  const fns = new Map<PropertyKey, unknown>();
  const self: any = new Proxy(function () {}, {
    get(_t, p) {
      if (p === 'tag') return tag;
      if (store.has(p)) return store.get(p);
      if (p === 'connect') {
        return (dest: unknown) => {
          log.push({ from: self, to: dest });
          return dest;
        };
      }
      if (p === 'getChannelData') return () => new Float32Array(16);
      if (p === 'length') return 0;
      if (!fns.has(p)) fns.set(p, fakeNode(log, `${tag}.${String(p)}`));
      return fns.get(p);
    },
    set(_t, p, v) {
      store.set(p, v);
      return true;
    },
    apply: () => undefined,
  });
  return self;
}

function installFakeAudio() {
  const log: { from: any; to: any }[] = [];
  const created: any[] = [];
  class FakeCtx {
    currentTime = 0;
    sampleRate = 44100;
    state = 'running';
    destination = fakeNode(log, 'destination');
    addEventListener() {}
    async resume() {}
    constructor() {
      return new Proxy(this, {
        get: (t: any, p) => {
          if (p in t) return t[p];
          return (..._a: unknown[]) => {
            const n = fakeNode(log, String(p));
            created.push(n);
            return n;
          };
        },
      });
    }
  }
  vi.stubGlobal('AudioContext', FakeCtx);
  return { log, created };
}

const drumId = [...drumParams.keys()][0];
const drumTarget = { id: 'd1', instrumentId: drumId, label: 'd1', zone: 'centre' } as unknown as Target;

/** Four drum hits 500 ms apart, then return (response is planned at last hit + 250 ms). */
function playGroove(engine: ReturnType<typeof createEngine>) {
  for (let i = 0; i < 4; i++) {
    engine.playTarget('d1');
    if (i < 3) vi.advanceTimersByTime(500);
  }
}

describe('Background_Singers wiring', () => {
  let env: ReturnType<typeof installFakeAudio>;
  beforeEach(() => {
    vi.useFakeTimers();
    env = installFakeAudio();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('singers default to off and can be turned on', () => {
    expect(SINGERS_DEFAULT).toBe(false);
    const e = createEngine([drumTarget]);
    expect(e.singersEnabled).toBe(false);
    e.setSingers(true);
    expect(e.singersEnabled).toBe(true);
  });

  it('planResponseTimer returns null without a drum groove', () => {
    expect(planResponseTimer([], 1000)).toBeNull();
  });

  it('a response fires after the gap and its voice connects to masterGain', () => {
    const e = createEngine([drumTarget]);
    e.setSingers(true);
    playGroove(e);
    const before = env.log.filter((l) => l.to === e.masterGain).length;
    vi.advanceTimersByTime(249);
    expect(env.log.filter((l) => l.to === e.masterGain).length).toBe(before);
    vi.advanceTimersByTime(2);
    expect(env.log.filter((l) => l.to === e.masterGain).length).toBeGreaterThan(before);
  });

  it('a new drum hit cancels the pending response', () => {
    const e = createEngine([drumTarget]);
    e.setSingers(true);
    playGroove(e);
    const before = env.log.filter((l) => l.to === e.masterGain).length;
    vi.advanceTimersByTime(100);
    e.playTarget('d1');
    const afterHit = env.log.filter((l) => l.to === e.masterGain).length;
    vi.advanceTimersByTime(160); // old timer would have fired by now
    expect(env.log.filter((l) => l.to === e.masterGain).length).toBe(afterHit);
    expect(afterHit).toBeGreaterThan(before); // only the new drum voice
  });

  it('turning singers off cancels the pending response', () => {
    const e = createEngine([drumTarget]);
    e.setSingers(true);
    playGroove(e);
    e.setSingers(false);
    const n = env.log.length;
    vi.advanceTimersByTime(1000);
    expect(env.log.length).toBe(n);
  });

  it('exposes groove and time since last hit', () => {
    const e = createEngine([drumTarget]);
    expect(e.msSinceLastHit(performance.now())).toBe(Infinity);
    playGroove(e);
    const now = performance.now();
    expect(e.getGroove(now).isDrumGroove).toBe(true);
    expect(e.msSinceLastHit(now + 40)).toBe(40);
  });
});
