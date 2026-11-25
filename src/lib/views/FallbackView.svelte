<script lang="ts">
  import type { Target } from '../instruments';
  import type { PresentationConfig } from '../motion';
  import { buildKeymap } from '../keymap';

  interface Props {
    targets: Target[];
    presentation: PresentationConfig;
    onPlay: (id: string) => void;
    onRelease: (id: string) => void;
  }

  let { targets, presentation, onPlay, onRelease }: Props = $props();

  // Held Targets (flute holes, enkwanzi pipes) sound until released (Req 1.5).
  const isHeld = (t: Target) => t.zone === 'hole' || t.zone === 'pipe';

  const groups = $derived.by(() => {
    const m = new Map<string, Target[]>();
    for (const t of targets) {
      const list = m.get(t.instrumentId);
      if (list) list.push(t);
      else m.set(t.instrumentId, [t]);
    }
    return [...m.entries()];
  });

  const keymap = $derived(buildKeymap(targets));
  const byId = $derived(new Map(targets.map((t) => [t.id, t])));

  // Visual feedback state.
  let pressed = $state<Record<string, number>>({});
  // pointerId -> targetId (multi-touch, Req 1.3).
  const pointers = new Map<number, string>();
  // physical key code -> targetId, so key-up releases even if modifiers changed.
  const heldKeys = new Map<string, string>();

  function press(id: string) {
    pressed[id] = (pressed[id] ?? 0) + 1;
    onPlay(id);
  }

  function lift(id: string) {
    const n = (pressed[id] ?? 0) - 1;
    if (n > 0) pressed[id] = n;
    else delete pressed[id];
    const t = byId.get(id);
    if (t && isHeld(t)) onRelease(id);
  }

  function onPointerDown(e: PointerEvent, id: string) {
    if (pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, id);
    (e.currentTarget as Element | null)?.setPointerCapture?.(e.pointerId);
    press(id);
  }

  function onPointerEnd(e: PointerEvent) {
    const id = pointers.get(e.pointerId);
    if (id === undefined) return;
    pointers.delete(e.pointerId);
    lift(id);
  }

  function keyName(e: KeyboardEvent): string {
    let base = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // Alt can change the produced character; use the physical key instead.
    if (e.code.startsWith('Key')) base = e.code.slice(3).toLowerCase();
    else if (e.code.startsWith('Digit')) base = e.code.slice(5);
    return (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + base;
  }

  function resolve(e: KeyboardEvent): string | undefined {
    if (e.ctrlKey || e.metaKey) return undefined;
    return keymap.get(keyName(e));
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.repeat) return;
    const id = resolve(e);
    if (id === undefined || heldKeys.has(e.code)) return;
    e.preventDefault();
    heldKeys.set(e.code, id);
    press(id);
  }

  function onKeyUp(e: KeyboardEvent) {
    const id = heldKeys.get(e.code);
    if (id === undefined) return;
    heldKeys.delete(e.code);
    lift(id);
  }

  $effect(() => {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });
</script>

<div class="fallback-view" data-presentation={presentation.mode}>
  {#each groups as [instrumentId, items] (instrumentId)}
    <section class="instrument-group" aria-label={instrumentId}>
      <h3 class="instrument-name">{instrumentId}</h3>
      <div class="targets">
        {#each items as t (t.id)}
          <button
            type="button"
            class="target glow"
            class:glow-pulse={presentation.glowPulse}
            class:glow-hit={pressed[t.id] > 0}
            data-target-id={t.id}
            data-held={isHeld(t) ? 'true' : undefined}
            aria-label={t.label}
            aria-pressed={pressed[t.id] > 0}
            aria-keyshortcuts={t.key}
            onpointerdown={(e) => onPointerDown(e, t.id)}
            onpointerup={onPointerEnd}
            onpointercancel={onPointerEnd}
            onlostpointercapture={onPointerEnd}
            oncontextmenu={(e) => e.preventDefault()}
          >
            <span class="target-key">{t.key}</span>
          </button>
        {/each}
      </div>
    </section>
  {/each}
</div>

<style>
  .fallback-view {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 0.5rem;
  }
  .instrument-name {
    margin: 0 0 0.4rem;
    font-size: 0.95rem;
    color: var(--fg-dim);
  }
  .targets {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .target {
    min-width: 48px;
    min-height: 48px;
    padding: 0.4rem 0.6rem;
    background: var(--bg-elev);
    color: var(--fg);
    border-radius: 8px;
    font: inherit;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .target:focus-visible {
    outline: 2px solid var(--accent-hit);
    outline-offset: 2px;
  }
  .target-key {
    font-size: 0.75rem;
    opacity: 0.8;
  }
</style>
