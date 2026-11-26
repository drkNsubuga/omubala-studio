/** Lookahead scheduler: fires events a little before they are due, in AudioContext seconds. */
import type { ScheduledEvent } from '../looper';

export const TICK_MS = 25;
export const LOOKAHEAD_MS = 100;
export const START_DELAY_S = 0.05;

export interface SchedulerDeps {
  nowSec(): number;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  fire(ev: ScheduledEvent, whenSec: number): void;
  onEnd?(): void;
}
export interface SchedulerSource {
  /** Events with atMs in [fromMs, toMs). */
  window(fromMs: number, toMs: number): ScheduledEvent[];
  /** null for the Loop, which never ends. */
  endMs: number | null;
}
export interface Scheduler {
  start(posMs: number, source: SchedulerSource): void;
  pause(): number;
  stop(): void;
  positionMs(): number;
  /** End of the span of events already handed out (ms). */
  cursorMs(): number;
  readonly running: boolean;
}

export function createScheduler(deps: SchedulerDeps): Scheduler {
  let timer: unknown = null;
  let running = false;
  let anchorSec = 0;
  let p0 = 0;
  let cursor = 0;
  let source: SchedulerSource | null = null;

  const clear = () => {
    if (timer !== null) deps.clearTimer(timer);
    timer = null;
  };
  const position = () => p0 + Math.max(0, deps.nowSec() - anchorSec) * 1000;

  function tick() {
    timer = null;
    if (!running || !source) return;
    const src = source;
    const nowPos = p0 + (deps.nowSec() - anchorSec) * 1000;
    let to = Math.max(cursor, nowPos + LOOKAHEAD_MS);
    if (src.endMs !== null) to = Math.min(to, src.endMs + 1);
    for (const ev of src.window(cursor, to)) deps.fire(ev, anchorSec + (ev.atMs - p0) / 1000);
    cursor = to;
    if (src.endMs !== null && cursor >= src.endMs + 1 && nowPos >= src.endMs) {
      running = false;
      source = null;
      deps.onEnd?.();
      return;
    }
    timer = deps.setTimer(tick, TICK_MS);
  }

  return {
    start(posMs, src) {
      clear();
      source = src;
      p0 = posMs;
      cursor = posMs;
      anchorSec = deps.nowSec() + START_DELAY_S;
      running = true;
      tick();
    },
    pause() {
      const p = running ? position() : p0;
      running = false;
      clear();
      p0 = p;
      return p;
    },
    stop() {
      running = false;
      source = null;
      clear();
    },
    positionMs: () => (running ? position() : p0),
    cursorMs: () => cursor,
    get running() {
      return running;
    },
  };
}
