/** Replay sink: plays scheduled events through the engine and lights the Targets in time. */
import type { Engine } from './engine';
import type { ScheduledEvent } from '../looper';

export interface ReplaySinkDeps {
  engine: Pick<Engine, 'playTarget' | 'releaseTarget' | 'playClick' | 'cancelScheduled'>;
  nowSec(): number;
  setLit(targetId: string, on: boolean): void;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
}
export interface ReplaySink {
  fire(ev: ScheduledEvent, whenSec: number): void;
  releaseAll(): void;
  releaseTargets(ids: readonly string[]): void;
  readonly heldIds: ReadonlySet<string>;
}

export function createReplaySink(deps: ReplaySinkDeps): ReplaySink {
  const held = new Set<string>();
  const timers = new Map<unknown, string>(); // handle -> targetId ('' for none)
  const later = (fn: () => void, whenSec: number, id: string) => {
    const h = deps.setTimer(() => {
      timers.delete(h);
      fn();
    }, Math.max(0, (whenSec - deps.nowSec()) * 1000));
    timers.set(h, id);
  };
  const drop = (id: string) => {
    held.delete(id);
    for (const [h, tid] of [...timers]) {
      if (tid === id) {
        deps.clearTimer(h);
        timers.delete(h);
      }
    }
    deps.engine.releaseTarget(id);
    deps.setLit(id, false);
  };
  return {
    fire(ev, whenSec) {
      if (ev.kind === 'click') {
        deps.engine.playClick(ev.accent === true, whenSec);
        return;
      }
      const id = ev.targetId;
      if (!id) return;
      if (ev.kind === 'down') {
        const v = deps.engine.playTarget(id, undefined, whenSec);
        if (!v) return;
        held.add(id);
        later(() => deps.setLit(id, true), whenSec, id);
      } else {
        deps.engine.releaseTarget(id, whenSec);
        held.delete(id);
        later(() => deps.setLit(id, false), whenSec, id);
      }
    },
    releaseAll() {
      for (const id of new Set([...held, ...timers.values()])) if (id) drop(id);
      for (const h of timers.keys()) deps.clearTimer(h);
      timers.clear();
      held.clear();
      deps.engine.cancelScheduled();
    },
    releaseTargets(ids) {
      for (const id of ids) drop(id);
    },
    get heldIds() {
      return held;
    },
  };
}
