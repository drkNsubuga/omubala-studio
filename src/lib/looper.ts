/** Loop composer maths: tempo, quantise, layers, and window scheduling. Pure; UI limits only, not cultural claims. */
import { normaliseEvents, type NoteEvent } from './take';

export const BPM_MIN = 60;
export const BPM_MAX = 180;
export const DEFAULT_BPM = 100;
export const BEATS_PER_BAR = 4;
export const BARS_CHOICES = [1, 2, 4] as const;
export const MAX_LAYERS = 8;
export const MAX_LAYER_EVENTS = 500;
export const LOOP_EPS_MS = 1;
export const EXPORT_TAIL_MS = 1000;
export const EXPORT_REPEATS_CHOICES = [1, 2, 3, 4] as const;
export const DEFAULT_EXPORT_REPEATS = 2;
const MAX_PASSES = 1000;

export type Division = 'off' | 16;
export interface Layer {
  id: number;
  muted: boolean;
  events: NoteEvent[];
}

export function clampBpm(x: unknown): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) return DEFAULT_BPM;
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(x)));
}
export function clampBars(x: unknown): 1 | 2 | 4 {
  return x === 2 || x === 4 ? x : 1;
}
export function beatMs(bpm: number): number {
  return 60000 / clampBpm(bpm);
}
export function barMs(bpm: number): number {
  return BEATS_PER_BAR * beatMs(bpm);
}
export function loopLengthMs(bpm: number, bars: number): number {
  return clampBars(bars) * BEATS_PER_BAR * beatMs(bpm);
}
export function exportDurationMs(bpm: number, bars: number, repeats: number): number {
  const r = (EXPORT_REPEATS_CHOICES as readonly number[]).includes(repeats) ? repeats : DEFAULT_EXPORT_REPEATS;
  return r * loopLengthMs(bpm, bars) + EXPORT_TAIL_MS;
}
export function quantize(tMs: number, bpm: number, division: Division): number {
  if (division === 'off') return tMs;
  const step = barMs(bpm) / 16;
  return Math.round(tMs / step) * step;
}
export function quantizeInLoop(tMs: number, bpm: number, bars: number, division: Division): number {
  const max = loopLengthMs(bpm, bars) - LOOP_EPS_MS;
  return Math.max(0, Math.min(quantize(tMs, bpm, division), max));
}
export function latencyOffsetMs(outputLatencySec: unknown, baseLatencySec: unknown): number {
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const sec = ok(outputLatencySec) ? outputLatencySec : ok(baseLatencySec) ? baseLatencySec : 0;
  return Math.min(150, Math.max(0, sec * 1000));
}
export function buildLayer(raw: readonly NoteEvent[], bpm: number, bars: number, division: Division): NoteEvent[] {
  const L = loopLengthMs(bpm, bars);
  const kept = raw
    .filter((e) => Number.isFinite(e.t) && e.t >= 0 && e.t < L)
    .slice(0, MAX_LAYER_EVENTS)
    .map((e) => ({ ...e, t: quantizeInLoop(e.t, bpm, bars, division) }));
  return normaliseEvents(kept, L - LOOP_EPS_MS);
}

export type ScheduledKind = 'down' | 'up' | 'click';
export interface ScheduledEvent {
  atMs: number;
  kind: ScheduledKind;
  targetId?: string;
  accent?: boolean;
  layerId?: number;
}

export function scheduleWindow(
  layers: readonly Layer[],
  loopMs: number,
  loopStartMs: number,
  fromMs: number,
  toMs: number,
): ScheduledEvent[] {
  if (!(toMs > fromMs) || !(loopMs > 0)) return [];
  const k0 = Math.max(0, Math.floor((fromMs - loopStartMs) / loopMs));
  const k1 = Math.min(k0 + MAX_PASSES, Math.floor((toMs - loopStartMs - 1e-9) / loopMs));
  const out: ScheduledEvent[] = [];
  for (let k = k0; k <= k1; k++) {
    const base = loopStartMs + k * loopMs;
    for (const l of layers) {
      if (l.muted) continue;
      for (const e of l.events) {
        const at = base + e.t;
        if (at >= fromMs && at < toMs) out.push({ atMs: at, kind: e.type, targetId: e.targetId, layerId: l.id });
      }
    }
  }
  return out.sort((a, b) => a.atMs - b.atMs);
}

export function clickTimes(bpm: number, fromMs: number, toMs: number, loopStartMs: number): ScheduledEvent[] {
  if (!(toMs > fromMs)) return [];
  const beat = beatMs(bpm);
  const bar = barMs(bpm);
  const first = loopStartMs - bar;
  const n0 = Math.max(0, Math.ceil((fromMs - first) / beat - 1e-9));
  const out: ScheduledEvent[] = [];
  for (let n = n0; n < n0 + MAX_PASSES; n++) {
    const at = first + n * beat;
    if (at >= toMs) break;
    if (at < fromMs) continue;
    const rel = n * beat - bar;
    const accent = Math.abs(Math.round(rel / bar) * bar - rel) < 1e-6;
    out.push({ atMs: at, kind: 'click', accent });
  }
  return out;
}

export function addLayer(layers: readonly Layer[], events: NoteEvent[], id: number): { layers: Layer[]; added: boolean } {
  if (layers.length >= MAX_LAYERS) return { layers: [...layers], added: false };
  return { layers: [...layers, { id, muted: false, events }], added: true };
}
export function toggleMute(layers: readonly Layer[], id: number): Layer[] {
  return layers.map((l) => (l.id === id ? { ...l, muted: !l.muted } : l));
}
export function deleteLayer(layers: readonly Layer[], id: number): Layer[] {
  return layers.filter((l) => l.id !== id);
}
export function clearLayers(): Layer[] {
  return [];
}

export function loopPositionLabel(
  posMs: number,
  bpm: number,
  bars: number,
): { countIn: number | null; bar: number; beat: number } {
  const beat = beatMs(bpm);
  if (posMs < 0) {
    return { countIn: Math.min(BEATS_PER_BAR, Math.max(1, Math.ceil(-posMs / beat - 1e-9))), bar: 1, beat: 1 };
  }
  const b = clampBars(bars);
  const bar = barMs(bpm);
  const within = posMs % (bar * b);
  return { countIn: null, bar: Math.floor(within / bar) + 1, beat: Math.floor((within % bar) / beat) + 1 };
}
