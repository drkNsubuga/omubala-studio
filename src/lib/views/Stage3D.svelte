<script lang="ts">
  import type { Target } from '../instruments';
  import type { PresentationConfig } from '../motion';

  interface Props {
    targets: Target[];
    presentation: PresentationConfig;
    onPlay: (id: string) => void;
    onRelease: (id: string) => void;
    /** Show one instrument at a time. Matches Target.instrumentId exactly or as a prefix ("drum" -> "drum-low"). */
    instrumentId?: string;
  }
  let { targets, presentation, onPlay, onRelease, instrumentId }: Props = $props();

  // Procedural 3D scene built from CSS 3D transforms: no library, no assets.
  const shown = $derived.by(() => {
    if (!instrumentId) return targets;
    const sel = targets.filter(
      (t) => t.instrumentId === instrumentId || t.instrumentId.startsWith(instrumentId + '-'),
    );
    return sel.length > 0 ? sel : targets;
  });

  let hit = $state<Record<string, boolean>>({});
  const pointers = new Map<number, string>(); // pointerId -> target id (multi-touch)

  function flash(id: string) {
    hit[id] = true;
  }
  function unflash(id: string) {
    hit[id] = false;
  }

  function down(e: PointerEvent, t: Target) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, t.id);
    flash(t.id);
    onPlay(t.id);
  }
  function up(e: PointerEvent) {
    const id = pointers.get(e.pointerId);
    if (id === undefined) return;
    pointers.delete(e.pointerId);
    unflash(id);
    onRelease(id);
  }
  function keydown(e: KeyboardEvent, t: Target) {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      flash(t.id);
      onPlay(t.id);
    }
  }
  function keyup(e: KeyboardEvent, t: Target) {
    if (e.key === 'Enter' || e.key === ' ') {
      unflash(t.id);
      onRelease(t.id);
    }
  }

  // Shape depends on zone; pitched Targets scale with index/frequency.
  function style(t: Target, i: number, n: number): string {
    const f = n > 1 ? i / (n - 1) : 0;
    switch (t.zone) {
      case 'key':
        return `--w:${Math.round(44 - f * 14)}px;--h:${Math.round(150 - f * 70)}px;--r:6px`;
      case 'pipe':
        return `--w:36px;--h:${Math.round(60 + (1 - f) * 120)}px;--r:18px 18px 4px 4px`;
      case 'tine':
        return `--w:30px;--h:${Math.round(150 - f * 70)}px;--r:4px`;
      case 'string':
        return `--w:16px;--h:${Math.round(170 - f * 80)}px;--r:8px`;
      case 'hole':
        return `--w:44px;--h:44px;--r:50%`;
      case 'edge':
        return `--w:96px;--h:96px;--r:50%`;
      default: // centre
        return `--w:120px;--h:120px;--r:50%`;
    }
  }
</script>

<div
  class="stage"
  data-presentation={presentation.mode}
  role="group"
  aria-label="3D stage"
>
  <div class="scene" class:tilt={presentation.animation}>
    {#each shown as t, i (t.id)}
      <button
        type="button"
        class="glow shape zone-{t.zone}"
        class:glow-pulse={presentation.glowPulse}
        class:glow-hit={hit[t.id]}
        class:pressed={hit[t.id] && presentation.animation}
        style={style(t, i, shown.length)}
        aria-label={t.label}
        onpointerdown={(e) => down(e, t)}
        onpointerup={up}
        onpointercancel={up}
        onlostpointercapture={up}
        onkeydown={(e) => keydown(e, t)}
        onkeyup={(e) => keyup(e, t)}
        oncontextmenu={(e) => e.preventDefault()}
      ></button>
    {/each}
  </div>
</div>

<style>
  .stage {
    perspective: 700px;
    perspective-origin: 50% 20%;
    display: flex;
    justify-content: center;
    padding: 1.5rem 0.5rem;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    min-height: 260px;
  }
  .scene {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: center;
    align-items: flex-end;
    transform-style: preserve-3d;
    transform: rotateX(38deg);
    max-width: 100%;
  }
  .shape {
    width: var(--w);
    height: var(--h);
    border-radius: var(--r);
    min-width: 44px;
    background: radial-gradient(circle at 30% 25%, #2b2750, var(--bg-elev));
    transform: translateZ(0);
    cursor: pointer;
    touch-action: none;
    padding: 0;
  }
  .shape.pressed {
    transform: translateZ(-14px) scale(0.96);
  }
  .shape:not(.pressed) {
    transition: transform 120ms ease-out, box-shadow 120ms ease-out, background-color 120ms ease-out;
  }
  @media (prefers-reduced-motion: reduce) {
    .shape:not(.pressed) {
      transition: none;
    }
    .scene {
      transform: none;
    }
  }
  .shape:focus-visible {
    outline: 3px solid var(--accent-hit);
    outline-offset: 2px;
  }
</style>
