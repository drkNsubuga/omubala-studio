// Song timeline: a sequence of clips made from recorded Takes and the Loop, played one after another.
// Pure: no DOM, no audio.
import { scheduleWindow, type Layer, type ScheduledEvent } from './looper';
import type { Take } from './take';

export const MAX_CLIPS = 24;
export const MAX_REPEATS = 8;
export type SongClip =
  | { id: number; kind: 'take'; takeId: number; repeats: number }
  | { id: number; kind: 'loop'; repeats: number };
export interface SongSegment { clipId: number; startMs: number; endMs: number }
export interface BuiltSong { events: ScheduledEvent[]; durationMs: number; segments: SongSegment[] }

const clampRepeats = (n: unknown): number =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(MAX_REPEATS, Math.max(1, Math.round(n))) : 1;

/** Lays the clips end to end. Clips whose Take no longer exists, or a Loop with no unmuted layer, take no time. */
export function buildSong(clips: readonly SongClip[], takes: readonly Take[], layers: readonly Layer[], loopMs: number): BuiltSong {
  const events: ScheduledEvent[] = [];
  const segments: SongSegment[] = [];
  let t0 = 0;
  const loopOk = loopMs > 0 && layers.some((l) => !l.muted && l.events.length > 0);
  for (const c of clips) {
    const reps = clampRepeats(c.repeats);
    let len = 0;
    if (c.kind === 'take') {
      const tk = takes.find((t) => t.id === c.takeId);
      if (!tk || !(tk.durationMs > 0)) continue;
      for (let r = 0; r < reps; r++) {
        const base = t0 + r * tk.durationMs;
        for (const e of tk.events) events.push({ atMs: base + e.t, kind: e.type, targetId: e.targetId });
      }
      len = reps * tk.durationMs;
    } else {
      if (!loopOk) continue;
      len = reps * loopMs;
      events.push(...scheduleWindow(layers, loopMs, t0, t0, t0 + len));
    }
    segments.push({ clipId: c.id, startMs: t0, endMs: t0 + len });
    t0 += len;
  }
  events.sort((a, b) => a.atMs - b.atMs);
  return { events, durationMs: t0, segments };
}

/** Events with atMs in [fromMs, toMs). */
export function songWindow(song: BuiltSong, fromMs: number, toMs: number): ScheduledEvent[] {
  if (!(toMs > fromMs)) return [];
  return song.events.filter((e) => e.atMs >= fromMs && e.atMs < toMs);
}

export type NewClip = { kind: 'take'; takeId: number; repeats: number } | { kind: 'loop'; repeats: number };
export function addClip(clips: readonly SongClip[], clip: NewClip, id: number): SongClip[] {
  if (clips.length >= MAX_CLIPS) return [...clips];
  return [...clips, { ...clip, id, repeats: clampRepeats(clip.repeats) } as SongClip];
}
export function removeClip(clips: readonly SongClip[], id: number): SongClip[] {
  return clips.filter((c) => c.id !== id);
}
export function moveClip(clips: readonly SongClip[], id: number, dir: -1 | 1): SongClip[] {
  const i = clips.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= clips.length) return [...clips];
  const out = [...clips];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
export function setRepeats(clips: readonly SongClip[], id: number, repeats: number): SongClip[] {
  return clips.map((c) => (c.id === id ? { ...c, repeats: clampRepeats(repeats) } : c));
}

/** Silence kept after the last clip when a song is exported. */
export const EXPORT_SONG_TAIL_MS = 1000;
