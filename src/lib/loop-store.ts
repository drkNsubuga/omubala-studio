/** Loop_Set persistence in localStorage. Validates field by field; never throws. */
import {
  DEFAULT_BPM, MAX_LAYERS, MAX_LAYER_EVENTS, clampBars, clampBpm, loopLengthMs, type Division, type Layer,
} from './looper';
import { normaliseEvents, type NoteEvent } from './take';

export const LOOP_KEY = 'omuziki.loop.v1';
export interface LoopSet {
  bpm: number;
  bars: 1 | 2 | 4;
  quantize: Division;
  click: boolean;
  layers: Layer[];
}
export const DEFAULT_LOOP_SET: LoopSet = { bpm: DEFAULT_BPM, bars: 1, quantize: 'off', click: true, layers: [] };

function parseEvents(raw: unknown, loopMs: number): NoteEvent[] {
  if (!Array.isArray(raw)) return [];
  const ok: NoteEvent[] = [];
  for (const e of raw) {
    if (ok.length >= MAX_LAYER_EVENTS) break;
    if (!e || typeof e !== 'object') continue;
    const { t, targetId, type } = e as Record<string, unknown>;
    if (typeof t !== 'number' || !Number.isFinite(t) || t < 0 || t >= loopMs) continue;
    if (typeof targetId !== 'string' || targetId.length === 0 || targetId.length > 64) continue;
    if (type !== 'down' && type !== 'up') continue;
    ok.push({ t, targetId, type });
  }
  return normaliseEvents(ok, loopMs - 1);
}

export function parseLoopSet(raw: unknown): LoopSet {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const bpm = clampBpm(o.bpm);
  const bars = clampBars(o.bars);
  const loopMs = loopLengthMs(bpm, bars);
  const layers: Layer[] = [];
  const ids = new Set<number>();
  if (Array.isArray(o.layers)) {
    for (const l of o.layers) {
      if (layers.length >= MAX_LAYERS) break;
      if (!l || typeof l !== 'object') continue;
      const { id, muted, events } = l as Record<string, unknown>;
      if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || ids.has(id)) continue;
      if (typeof muted !== 'boolean' || !Array.isArray(events)) continue;
      ids.add(id);
      layers.push({ id, muted, events: parseEvents(events, loopMs) });
    }
  }
  return {
    bpm,
    bars,
    quantize: o.quantize === 16 ? 16 : 'off',
    click: typeof o.click === 'boolean' ? o.click : true,
    layers,
  };
}
export function serialiseLoopSet(s: LoopSet): string {
  return JSON.stringify(s);
}
function store(storage?: Storage): Storage | undefined {
  try {
    return storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  } catch {
    return undefined;
  }
}
export function loadLoopSet(storage?: Storage): LoopSet {
  try {
    const s = store(storage);
    const txt = s?.getItem(LOOP_KEY);
    return txt ? parseLoopSet(JSON.parse(txt)) : { ...DEFAULT_LOOP_SET, layers: [] };
  } catch {
    return { ...DEFAULT_LOOP_SET, layers: [] };
  }
}
export function saveLoopSet(set: LoopSet, storage?: Storage): void {
  try {
    store(storage)?.setItem(LOOP_KEY, serialiseLoopSet(set));
  } catch {
    /* storage unavailable: nothing saved */
  }
}
