<script lang="ts">
  import type { Target } from '../instruments';
  import type { PresentationConfig } from '../motion';
  import { keyLabel } from '../keymap';
  import { dictionary, t } from '../i18n';
  import { labelOr } from '../ui/cards';
  import { MIN_TOUCH_PX } from '../stage/small-screen';

  interface Props {
    targets: Target[];
    presentation: PresentationConfig;
    onPlay: (id: string) => void;
    onRelease: (id: string) => void;
    /** Targets held down by the keyboard (App owns key handling). */
    lit?: Record<string, boolean>;
    tr?: (key: string) => string;
  }

  let { targets, presentation, onPlay, onRelease, lit = {}, tr = (k: string) => t(dictionary, 'en', k) }: Props = $props();

  // Held Targets (flute holes, enkwanzi pipes) sound until released (Req 1.5).
  const isHeld = (t: Target) => t.zone === 'hole' || t.zone === 'pipe' || t.zone === 'finger';

  const groups = $derived.by(() => {
    const m = new Map<string, Target[]>();
    for (const t of targets) {
      const list = m.get(t.instrumentId);
      if (list) list.push(t);
      else m.set(t.instrumentId, [t]);
    }
    return [...m.entries()];
  });

  const groupName = (id: string) => labelOr(tr, `instrument.${id}`, id);

  const byId = $derived(new Map(targets.map((t) => [t.id, t])));

  // Visual feedback state.
  let pressed = $state<Record<string, number>>({});
  // pointerId -> targetId (multi-touch, Req 1.3).
  const pointers = new Map<number, string>();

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

</script>

<div class="fallback-view" role="group" aria-label={tr('fallback.view')} style="--min-touch: {MIN_TOUCH_PX}px" data-presentation={presentation.mode}>
  {#each groups as [instrumentId, items] (instrumentId)}
    <section class="instrument-group" aria-label={groupName(instrumentId)}>
      <h3 class="instrument-name">{groupName(instrumentId)}</h3>
      <div class="targets">
        {#each items as t (t.id)}
          <button
            type="button"
            class="target glow"
            class:glow-pulse={presentation.glowPulse}
            class:glow-hit={pressed[t.id] > 0 || lit[t.id]}
            data-target-id={t.id}
            data-held={isHeld(t) ? 'true' : undefined}
            aria-label={t.label}
            aria-pressed={pressed[t.id] > 0 || !!lit[t.id]}
            aria-keyshortcuts={t.key ? keyLabel(t.key) : undefined}
            onpointerdown={(e) => onPointerDown(e, t.id)}
            onpointerup={onPointerEnd}
            onpointercancel={onPointerEnd}
            onlostpointercapture={onPointerEnd}
            oncontextmenu={(e) => e.preventDefault()}
          >
            {#if t.key}<span class="target-key">{keyLabel(t.key)}</span>{/if}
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
    min-width: max(48px, var(--min-touch, 44px));
    min-height: max(48px, var(--min-touch, 44px));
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
