// Learn Mode engine: lesson parsing, hit classification, score summary,
// and a minimal clock-driven scheduler. Pure logic, no DOM or audio.
// Timing windows come from tech.md; do not re-derive them elsewhere.

export interface LessonEvent {
  atMs: number;
  targetId: string;
}

export interface Lesson {
  id: string;
  instrumentId: string;
  status: 'TBC' | 'confirmed';
  events: LessonEvent[];
  /** Metronome tempo for the lesson (UI practice value, TBC). */
  bpm?: number;
  title?: string;
  note?: string;
}

export type LoadResult =
  | { ok: true; lesson: Lesson }
  | { ok: false; file: string; reason: string };

function fail(file: string, reason: string): LoadResult {
  return { ok: false, file, reason };
}

/** Validates a parsed lesson JSON value. Never throws. (Req 4.1, 4.6) */
export function parseLesson(file: string, json: unknown): LoadResult {
  try {
    if (typeof json !== 'object' || json === null || Array.isArray(json)) {
      return fail(file, 'Lesson must be a JSON object');
    }
    const obj = json as Record<string, unknown>;
    const events = obj.events;
    if (events === undefined) return fail(file, 'Missing "events"');
    if (!Array.isArray(events)) return fail(file, '"events" must be an array');
    if (events.length === 0) return fail(file, '"events" must not be empty');

    const parsed: LessonEvent[] = [];
    for (let i = 0; i < events.length; i++) {
      const e = events[i] as unknown;
      if (typeof e !== 'object' || e === null) {
        return fail(file, `Event ${i} must be an object`);
      }
      const { atMs, targetId } = e as Record<string, unknown>;
      if (typeof atMs !== 'number' || !Number.isFinite(atMs)) {
        return fail(file, `Event ${i} is missing a numeric "atMs"`);
      }
      if (typeof targetId !== 'string' || targetId.length === 0) {
        return fail(file, `Event ${i} is missing a string "targetId"`);
      }
      parsed.push({ atMs, targetId });
    }

    const id = typeof obj.id === 'string' && obj.id ? obj.id : file;
    // instrumentId is a free string (shipped files use e.g. "drum").
    const instrumentId =
      typeof obj.instrumentId === 'string' && obj.instrumentId ? obj.instrumentId : '';
    const status: 'TBC' | 'confirmed' = obj.status === 'confirmed' ? 'confirmed' : 'TBC';

    const bpm = typeof obj.bpm === 'number' && Number.isFinite(obj.bpm) ? Math.min(180, Math.max(60, Math.round(obj.bpm))) : undefined;
    const title = typeof obj.title === 'string' && obj.title ? obj.title : undefined;
    const note = typeof obj.note === 'string' && obj.note ? obj.note : undefined;
    return { ok: true, lesson: { id, instrumentId, status, events: parsed, ...(bpm ? { bpm } : {}), ...(title ? { title } : {}), ...(note ? { note } : {}) } };
  } catch (err) {
    return fail(file, err instanceof Error ? err.message : 'Unreadable lesson');
  }
}

export type HitGrade = 'perfect' | 'good' | 'miss';
export const PERFECT_MS = 60; // from steering/tech.md
export const GOOD_MS = 150; // from steering/tech.md

/** Grades a hit by absolute timing error. (Req 4.4) */
export function classifyHit(deltaMs: number): HitGrade {
  const d = Math.abs(deltaMs);
  if (d <= PERFECT_MS) return 'perfect';
  if (d <= GOOD_MS) return 'good';
  return 'miss';
}

export interface ScoreSummary {
  perfect: number;
  good: number;
  miss: number;
  total: number;
}

/** Counts grades. (Req 4.5) */
export function summarize(grades: HitGrade[]): ScoreSummary {
  const s: ScoreSummary = { perfect: 0, good: 0, miss: 0, total: grades.length };
  for (const g of grades) s[g]++;
  return s;
}

// ---------------------------------------------------------------------------
// Minimal scheduler (Req 4.3): tracks which event each hit applies to.
// Time is supplied by the caller (ms since lesson start), so it is testable
// and independent of any clock source.
// ---------------------------------------------------------------------------

export interface Scheduler {
  /** Register a hit at `nowMs`; returns the grade, or null if no event is open. */
  hit(nowMs: number): HitGrade | null;
  /** Advance time; events whose miss window has closed are graded 'miss'. */
  tick(nowMs: number): void;
  /** True once every event has been graded. */
  readonly done: boolean;
  /** Grades in event order (undefined entries are still pending). */
  grades(): HitGrade[];
  summary(): ScoreSummary;
}

export function createScheduler(lesson: Lesson): Scheduler {
  const events = [...lesson.events].sort((a, b) => a.atMs - b.atMs);
  const results: (HitGrade | undefined)[] = new Array(events.length).fill(undefined);

  function tick(nowMs: number): void {
    for (let i = 0; i < events.length; i++) {
      if (results[i] === undefined && nowMs - events[i].atMs > GOOD_MS) results[i] = 'miss';
    }
  }

  function hit(nowMs: number): HitGrade | null {
    tick(nowMs);
    let best = -1;
    let bestAbs = Infinity;
    for (let i = 0; i < events.length; i++) {
      if (results[i] !== undefined) continue;
      const abs = Math.abs(nowMs - events[i].atMs);
      if (abs < bestAbs) {
        bestAbs = abs;
        best = i;
      }
    }
    if (best < 0) return null;
    const grade = classifyHit(bestAbs);
    // A stray hit far from any open event does not consume it.
    if (grade === 'miss') return 'miss';
    results[best] = grade;
    return grade;
  }

  return {
    hit,
    tick,
    get done() {
      return results.every((r) => r !== undefined);
    },
    grades: () => results.filter((r): r is HitGrade => r !== undefined),
    summary: () => summarize(results.filter((r): r is HitGrade => r !== undefined)),
  };
}
