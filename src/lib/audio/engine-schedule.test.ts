import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadTargets, tunings } from '../instruments';

interface FakeNode {
  kind: string;
  connections: unknown[];
  starts: number[];
  stops: number[];
  [k: string]: unknown;
}
const nodes: FakeNode[] = [];
let currentTime = 1;

function param() {
  return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} };
}
function makeNode(kind: string): FakeNode {
  const n: FakeNode = {
    kind,
    connections: [],
    starts: [],
    stops: [],
    gain: param(),
    frequency: param(),
    detune: param(),
    Q: param(),
    type: '',
    connect(dest: unknown) {
      n.connections.push(dest);
      return dest;
    },
    disconnect() {},
    start(t?: number) {
      n.starts.push(t ?? currentTime);
    },
    stop(t?: number) {
      n.stops.push(t ?? currentTime);
    },
  };
  nodes.push(n);
  return n;
}
class FakeCtx {
  sampleRate = 8000;
  state = 'running';
  destination = makeNode('destination');
  get currentTime() {
    return currentTime;
  }
  addEventListener() {}
  resume() {
    return Promise.resolve();
  }
  createGain = () => makeNode('gain');
  createOscillator = () => makeNode('osc');
  createBufferSource = () => makeNode('bufsrc');
  createBiquadFilter = () => makeNode('filter');
  createBuffer = (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) });
}

describe('engine scheduling', () => {
  beforeEach(() => {
    nodes.length = 0;
    currentTime = 1;
    vi.useFakeTimers();
    vi.stubGlobal('AudioContext', FakeCtx);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  async function make() {
    const { createEngine } = await import('./engine');
    return createEngine();
  }
  const targets = loadTargets(tunings).targets;
  const xylo = targets.find((t) => t.instrumentId === 'xylophone')!;
  const flute = targets.find((t) => t.instrumentId === 'flute')!;

  it('playTarget with when starts the voice at when and defers the hit log', async () => {
    const e = await make();
    expect(e.msSinceLastHit(0)).toBe(Infinity);
    const v = e.playTarget(xylo.id, undefined, currentTime + 0.5);
    expect(v?.startedAt).toBeCloseTo(1.5);
    expect(e.msSinceLastHit(performance.now())).toBe(Infinity);
    vi.advanceTimersByTime(600);
    expect(Number.isFinite(e.msSinceLastHit(performance.now()))).toBe(true);
  });
  it('cancelScheduled clears deferred hit-log timers', async () => {
    const e = await make();
    e.playTarget(xylo.id, undefined, currentTime + 0.5);
    e.cancelScheduled();
    vi.advanceTimersByTime(600);
    expect(e.msSinceLastHit(performance.now())).toBe(Infinity);
  });
  it('releaseTarget with when schedules the stop at that time', async () => {
    const e = await make();
    e.playTarget(flute.id);
    const before = nodes.filter((n) => n.kind === 'osc').flatMap((n) => n.stops).length;
    e.releaseTarget(flute.id, currentTime + 2);
    const stops = nodes.filter((n) => n.kind === 'osc' || n.kind === 'bufsrc').flatMap((n) => n.stops);
    expect(stops.length).toBeGreaterThan(before);
    expect(stops.some((s) => s >= 3)).toBe(true);
  });
  it('playClick connects only to the click gain, never to masterGain', async () => {
    const e = await make();
    const before = nodes.length;
    e.playClick(true, currentTime + 0.1);
    const osc = nodes.slice(before).find((n) => n.kind === 'osc')!;
    const gain = osc.connections[0] as FakeNode;
    const click = gain.connections[0] as FakeNode;
    expect(click).not.toBe(e.masterGain as unknown);
    expect(click.connections).toContain((e.ctx as unknown as FakeCtx).destination);
    expect(nodes.some((n) => n !== (e.masterGain as unknown) && n.connections.includes(e.masterGain) && n === click)).toBe(false);
  });
  it('an ensaasi shaker target makes a voice', async () => {
    const e = await make();
    const sh = targets.find((t) => t.instrumentId === 'ensaasi')!;
    const v = e.playTarget(sh.id);
    expect(v).not.toBeNull();
    expect(nodes.some((n) => n.kind === 'bufsrc' && n.starts.length > 0)).toBe(true);
  });
  it('an endingidi finger position makes a held voice that stops on release', async () => {
    const e = await make();
    const fp = targets.find((t) => t.instrumentId === 'endingidi')!;
    expect(fp.zone).toBe('finger');
    expect(e.playTarget(fp.id)).not.toBeNull();
    expect(nodes.some((n) => n.kind === 'osc' && n.starts.length > 0)).toBe(true);
    const before = nodes.flatMap((n) => n.stops).length;
    e.releaseTarget(fp.id);
    expect(nodes.flatMap((n) => n.stops).length).toBeGreaterThan(before);
  });
  it('a call without when behaves as before', async () => {
    const e = await make();
    const v = e.playTarget(xylo.id);
    expect(v?.startedAt).toBe(1);
    expect(Number.isFinite(e.msSinceLastHit(performance.now()))).toBe(true);
  });
});
