import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createSession, type SessionDeps } from './session';
import { barMs, loopLengthMs, MAX_LAYERS } from './looper';
import { LOOP_KEY } from './loop-store';
import type { PickerId } from './picker';

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  } as Storage;
}

function harness(opts: { picker?: (id: string) => PickerId | undefined } = {}) {
  const ctx = { currentTime: 100, outputLatency: 0, baseLatency: 0 };
  const calls: string[] = [];
  const lit = new Set<string>();
  let active: PickerId[] = ['drums'];
  const engine = {
    ctx,
    masterGain: {},
    playTarget: (id: string) => {
      calls.push(`down:${id}`);
      return {};
    },
    releaseTarget: (id: string) => void calls.push(`up:${id}`),
    playClick: () => void calls.push('click'),
    cancelScheduled: () => {},
  };
  const rec = { isRecording: false, start: vi.fn(() => { rec.isRecording = true; }), stop: vi.fn(async () => { rec.isRecording = false; return new Blob(['x']); }), dispose: vi.fn() };
  const share = vi.fn(async () => 'download' as const);
  const dl = vi.fn();
  const storage = memStorage();
  const deps: SessionDeps = {
    engine: engine as never,
    createRecorder: () => rec,
    shareOrDownload: share as never,
    downloadFile: dl,
    setLit: (id, on) => void (on ? lit.add(id) : lit.delete(id)),
    getActive: () => active,
    setActive: (ids) => void (active = ids),
    pickerOf: opts.picker ?? ((id) => (id.startsWith('drum') ? 'drums' : id.startsWith('fl') ? 'flute' : id.startsWith('xy') ? 'xylophone' : id.startsWith('ad') ? 'adungu' : undefined)),
    storage,
  };
  const s = createSession(deps);
  const advance = (ms: number) => {
    for (let i = 0; i < ms; i += 10) {
      ctx.currentTime += 0.01;
      vi.advanceTimersByTime(10);
    }
  };
  return { s, ctx, calls, lit, rec, share, dl, storage, advance, active: () => active };
}

describe('session', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  async function makeTake(h: ReturnType<typeof harness>, ids = ['drum-a']) {
    h.s.record();
    h.advance(100);
    for (const id of ids) {
      h.s.noteDown(id);
      h.advance(100);
      h.s.noteUp(id);
      h.advance(50);
    }
    await h.s.stop();
  }

  it('records presses and releases into a Take with a Blob', async () => {
    const h = harness();
    await makeTake(h, ['drum-a', 'drum-b']);
    expect(h.s.state.takes.length).toBe(1);
    expect(h.s.state.takes[0].eventCount).toBe(4);
    expect(h.s.state.takes[0].hasBlob).toBe(true);
    expect(h.s.state.mode).toBe('idle');
  });

  it('replayed events are not recorded', async () => {
    const h = harness();
    await makeTake(h);
    h.s.play();
    h.advance(300);
    expect(h.calls).toContain('down:drum-a');
    expect(h.s.state.takes[0].eventCount).toBe(2);
  });

  it('Play activates needed instruments, Stop restores, userChangedActive cancels restore', async () => {
    const h = harness();
    await makeTake(h, ['flute-1']);
    h.s.play();
    expect(h.active()).toEqual(['flute']);
    await h.s.stop();
    expect(h.active()).toEqual(['drums']);
    h.s.play();
    expect(h.active()).toEqual(['flute']);
    h.s.userChangedActive();
    await h.s.stop();
    expect(h.active()).toEqual(['flute']);
  });

  it('a Take with four instruments activates three and sets take.undisplayed', async () => {
    const h = harness();
    await makeTake(h, ['drum-a', 'flute-1', 'xy-1', 'ad-1']);
    h.s.play();
    expect(h.active().length).toBe(3);
    expect(h.s.state.notice).toBe('take.undisplayed');
  });

  it('Pause keeps the position and releases held Targets; Play continues', async () => {
    const h = harness();
    h.s.record();
    h.advance(50);
    h.s.noteDown('flute-1');
    h.advance(900);
    h.s.noteUp('flute-1');
    await h.s.stop();
    h.s.play();
    h.advance(400);
    h.s.pause();
    const p = h.s.state.positionMs;
    expect(h.s.state.mode).toBe('paused');
    expect(h.calls).toContain('up:flute-1');
    h.advance(1000);
    expect(h.s.state.positionMs).toBeCloseTo(p, 0);
    h.s.play();
    expect(h.s.state.mode).toBe('playing');
    h.advance(100);
    expect(h.s.state.positionMs).toBeGreaterThan(p);
  });

  it('a Take ends by itself and goes idle', async () => {
    const h = harness();
    await makeTake(h);
    h.s.play();
    h.advance(1000);
    expect(h.s.state.mode).toBe('idle');
  });

  it('records a Layer after a Count_In and keeps playing; Stop in the Count_In discards', async () => {
    const h = harness();
    h.s.setSource('loop');
    h.s.setBpm(120);
    h.s.recordLayer();
    expect(h.s.state.loop.phase).toBe('countIn');
    h.advance(500);
    await h.s.stop();
    expect(h.s.state.loop.layers.length).toBe(0);
    h.s.recordLayer();
    h.advance(barMs(120) + 60 + 200);
    expect(h.s.state.loop.phase).toBe('recording');
    h.s.noteDown('drum-a');
    h.advance(50);
    h.s.noteUp('drum-a');
    h.advance(loopLengthMs(120, 1) + 100);
    expect(h.s.state.loop.layers.length).toBe(1);
    expect(h.s.state.loop.layers[0].eventCount).toBe(2);
    expect(h.s.state.mode).toBe('playing');
    expect(JSON.parse(h.storage.getItem(LOOP_KEY)!).layers.length).toBe(1);
    expect(h.s.state.loop.locked).toBe(true);
    h.s.setBpm(90);
    expect(h.s.state.loop.bpm).toBe(120);
  });

  it('downloadTake saves the take straight to a file, not through share', async () => {
    const h = harness();
    await makeTake(h);
    h.s.downloadTake();
    expect(h.dl).toHaveBeenCalledTimes(1);
    expect(h.dl.mock.calls[0][1]).toBe('omubala-take');
    expect(h.share).not.toHaveBeenCalled();
  });

  it('refuses a ninth Layer with loop.limit', () => {
    const h = harness();
    const layers = Array.from({ length: MAX_LAYERS }, (_, i) => ({ id: i, muted: false, events: [] }));
    h.storage.setItem(LOOP_KEY, JSON.stringify({ bpm: 100, bars: 1, quantize: 'off', click: true, layers }));
    const s2 = createSession({ ...(harnessDeps(h) as SessionDeps) });
    s2.setSource('loop');
    s2.recordLayer();
    expect(s2.state.notice).toBe('loop.limit');
    expect(s2.state.mode).toBe('idle');
  });

  it('mute and delete release the Layer Targets and save', () => {
    const h = harness();
    h.storage.setItem(LOOP_KEY, JSON.stringify({ bpm: 100, bars: 1, quantize: 'off', click: true, layers: [{ id: 3, muted: false, events: [{ t: 10, targetId: 'drum-a', type: 'down' }, { t: 20, targetId: 'drum-a', type: 'up' }] }] }));
    const s2 = createSession(harnessDeps(h) as SessionDeps);
    s2.toggleMute(3);
    expect(s2.state.loop.layers[0].muted).toBe(true);
    expect(h.calls).toContain('up:drum-a');
    s2.deleteLayer(3);
    expect(s2.state.loop.layers.length).toBe(0);
    expect(JSON.parse(h.storage.getItem(LOOP_KEY)!).layers).toEqual([]);
  });

  it('Export shares once; Stop during Export discards', async () => {
    const h = harness();
    h.storage.setItem(LOOP_KEY, JSON.stringify({ bpm: 180, bars: 1, quantize: 'off', click: true, layers: [{ id: 1, muted: false, events: [{ t: 10, targetId: 'drum-a', type: 'down' }, { t: 20, targetId: 'drum-a', type: 'up' }] }] }));
    const s2 = createSession(harnessDeps(h) as SessionDeps);
    const p = s2.exportMix(1);
    expect(s2.state.loop.exporting).toBe(true);
    h.advance(loopLengthMs(180, 1) + 1200);
    await p;
    expect(h.share).toHaveBeenCalledTimes(1);
    const p2 = s2.exportMix(1);
    h.advance(200);
    await s2.stop();
    await p2;
    expect(h.share).toHaveBeenCalledTimes(1);
    expect(s2.state.loop.exporting).toBe(false);
  });

  it('loads the saved Loop_Set at creation', () => {
    const h = harness();
    h.storage.setItem(LOOP_KEY, JSON.stringify({ bpm: 140, bars: 2, quantize: 16, click: false, layers: [] }));
    const s2 = createSession(harnessDeps(h) as SessionDeps);
    expect(s2.state.loop.bpm).toBe(140);
    expect(s2.state.loop.bars).toBe(2);
    expect(s2.state.loop.click).toBe(false);
  });

  it('Take recording ends at the cap with take.full', async () => {
    const h = harness();
    h.s.record();
    for (let i = 0; i < 4001; i++) {
      h.s.noteDown('drum-a');
      h.s.noteUp('drum-a');
    }
    await vi.advanceTimersByTimeAsync(0);
    expect(h.s.state.notice).toBe('take.full');
    expect(h.s.state.mode).toBe('idle');
  });
});

// Build deps that reuse a harness' fakes with a fresh Session.
function harnessDeps(h: ReturnType<typeof harness>): SessionDeps {
  return {
    engine: {
      ctx: h.ctx,
      masterGain: {},
      playTarget: (id: string) => { h.calls.push(`down:${id}`); return {}; },
      releaseTarget: (id: string) => void h.calls.push(`up:${id}`),
      playClick: () => {},
      cancelScheduled: () => {},
    } as never,
    createRecorder: () => h.rec,
    shareOrDownload: h.share as never,
    setLit: () => {},
    getActive: () => h.active(),
    setActive: () => {},
    pickerOf: () => undefined,
    storage: h.storage,
  };
}
