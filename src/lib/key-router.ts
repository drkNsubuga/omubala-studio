// Physical-key routing for the whole app (Requirements 11.1, 11.5, 11.6).
// One router tracks held codes so key-up releases the Target that key-down played,
// even if the keymap changed or a modifier was pressed in between.

export interface KeyLike {
  code: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  preventDefault?(): void;
}

export interface KeyRouterOptions {
  /** KeyboardEvent.code -> Target id for the current keymap. */
  resolve(code: string): string | undefined;
  down(id: string): void;
  up(id: string): void;
}

export function createKeyRouter(opts: KeyRouterOptions) {
  const held = new Map<string, string>();
  return {
    keyDown(e: KeyLike): void {
      if (e.repeat || e.ctrlKey || e.metaKey || held.has(e.code)) return;
      const id = opts.resolve(e.code);
      if (id === undefined) return;
      e.preventDefault?.();
      held.set(e.code, id);
      opts.down(id);
    },
    keyUp(e: KeyLike): void {
      const id = held.get(e.code);
      if (id === undefined) return;
      held.delete(e.code);
      opts.up(id);
    },
    /** Window blur or mode change: release everything still held. */
    releaseAll(): void {
      const ids = [...held.values()];
      held.clear();
      for (const id of ids) opts.up(id);
    },
    get size(): number {
      return held.size;
    },
  };
}
