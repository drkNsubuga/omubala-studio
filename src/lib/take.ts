/** Take model: recorded Note_Events, drafts, and activation planning. Pure; no DOM, no audio. */
import { MAX_ACTIVE, type PickerId } from './picker';

export type NoteType = 'down' | 'up';
export interface NoteEvent {
  t: number;
  targetId: string;
  type: NoteType;
}
export interface Take {
  id: number;
  durationMs: number;
  events: NoteEvent[];
}

export const MAX_TAKES = 5;
export const MAX_TAKE_MS = 300_000;
export const MAX_TAKE_EVENTS = 4000;

export interface TakeDraft {
  startMs: number;
  events: NoteEvent[];
  open: ReadonlySet<string>;
}

export function beginDraft(startMs: number): TakeDraft {
  return { startMs, events: [], open: new Set() };
}

export function isDraftFull(d: TakeDraft, nowMs: number): boolean {
  return d.events.length >= MAX_TAKE_EVENTS || nowMs - d.startMs >= MAX_TAKE_MS;
}

export function recordEvent(d: TakeDraft, nowMs: number, targetId: string, type: NoteType): TakeDraft {
  if (isDraftFull(d, nowMs)) return d;
  const t = Math.max(0, Math.round(nowMs - d.startMs));
  const open = new Set(d.open);
  const events = d.events.slice();
  if (type === 'up') {
    if (!open.has(targetId)) return d;
    open.delete(targetId);
    events.push({ t, targetId, type });
  } else {
    if (open.has(targetId)) {
      if (events.length + 2 > MAX_TAKE_EVENTS) return d;
      events.push({ t, targetId, type: 'up' });
    }
    open.add(targetId);
    events.push({ t, targetId, type });
  }
  return { startMs: d.startMs, events, open };
}

export function finishDraft(d: TakeDraft, nowMs: number, id: number): Take {
  const last = d.events.length ? d.events[d.events.length - 1].t : 0;
  const durationMs = Math.min(MAX_TAKE_MS, Math.max(last, Math.round(nowMs - d.startMs)));
  const events = d.events.slice();
  for (const targetId of d.open) events.push({ t: durationMs, targetId, type: 'up' });
  return { id, durationMs, events };
}

export function normaliseEvents(events: readonly NoteEvent[], endMs: number): NoteEvent[] {
  const end = Number.isFinite(endMs) ? Math.max(0, endMs) : 0;
  const sorted = events
    .filter((e) => e && typeof e.targetId === 'string' && (e.type === 'down' || e.type === 'up') && Number.isFinite(e.t))
    .map((e) => ({ t: Math.min(end, Math.max(0, e.t)), targetId: e.targetId, type: e.type }))
    .sort((a, b) => a.t - b.t);
  const out: NoteEvent[] = [];
  const open = new Set<string>();
  for (const e of sorted) {
    if (e.type === 'up') {
      if (!open.has(e.targetId)) continue;
      open.delete(e.targetId);
      out.push(e);
    } else {
      if (open.has(e.targetId)) out.push({ t: e.t, targetId: e.targetId, type: 'up' });
      open.add(e.targetId);
      out.push(e);
    }
  }
  for (const targetId of open) out.push({ t: end, targetId, type: 'up' });
  return out;
}

export function eventsBetween(events: readonly NoteEvent[], fromMs: number, toMs: number): NoteEvent[] {
  if (!(toMs > fromMs)) return [];
  return events.filter((e) => e.t >= fromMs && e.t < toMs);
}

export interface NotePair {
  targetId: string;
  downT: number;
  upT: number | null;
}

export function pairNotes(events: readonly NoteEvent[]): NotePair[] {
  const pairs: NotePair[] = [];
  const open = new Map<string, NotePair>();
  for (const e of events) {
    if (e.type === 'down') {
      const p: NotePair = { targetId: e.targetId, downT: e.t, upT: null };
      open.set(e.targetId, p);
      pairs.push(p);
    } else {
      const p = open.get(e.targetId);
      if (p) {
        p.upT = e.t;
        open.delete(e.targetId);
      }
    }
  }
  return pairs;
}

export function addTake(takes: readonly Take[], take: Take): Take[] {
  return [...takes, take].slice(-MAX_TAKES);
}

export function neededPickers(
  events: readonly NoteEvent[],
  pickerOf: (targetId: string) => PickerId | undefined,
): PickerId[] {
  const out: PickerId[] = [];
  for (const e of events) {
    const p = pickerOf(e.targetId);
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

export function planActivation(
  current: readonly PickerId[],
  needed: readonly PickerId[],
): { active: PickerId[]; unchanged: boolean; undisplayed: PickerId[] } {
  if (needed.length === 0 || needed.every((n) => current.includes(n))) {
    return { active: [...current], unchanged: true, undisplayed: [] };
  }
  return { active: needed.slice(0, MAX_ACTIVE), unchanged: false, undisplayed: needed.slice(MAX_ACTIVE) };
}
