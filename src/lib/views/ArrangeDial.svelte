<script lang="ts">
  import { DIAL_ACTIONS, DIAL_LAYOUT, DIAL_SIZE, isDisabledFor, ringAngleDelta, type DialAction } from '../stage/dial';

  interface Props {
    left: number;
    top: number;
    selectedIsDancer?: boolean;
    reducedMotion?: boolean;
    tr?: (key: string) => string;
    onAction: (action: DialAction) => void;
    onRingDrag: (deltaDeg: number, opts: { commit: boolean }) => void;
  }
  let { left, top, selectedIsDancer = false, reducedMotion = false, tr = (k: string) => k, onAction, onRingDrag }: Props = $props();

  // TODO(cultural-review): none; symbols are generic UI glyphs.
  const SYMBOL: Record<DialAction, string> = {
    'move-left': '\u2190',
    'move-right': '\u2192',
    'move-up': '\u2191',
    'move-down': '\u2193',
    'rotate-left': '\u21BA',
    'rotate-right': '\u21BB',
    'zoom-in': '+',
    'zoom-out': '\u2212',
    'orbit-left': '\u25C0',
    'orbit-right': '\u25B6',
    'orbit-up': '\u25B2',
    'orbit-down': '\u25BC',
    'select-next': '\u2192|',
    'select-previous': '|\u2190',
    'reset-layout': '\u27F2',
    done: '\u2713',
  };

  const ringOff = $derived(isDisabledFor('ring', selectedIsDancer));
  let root: HTMLDivElement;
  let last: { x: number; y: number } | null = null;
  let centre = { x: 0, y: 0 };

  function press(a: DialAction) {
    if (isDisabledFor(a, selectedIsDancer)) return;
    onAction(a);
  }

  function down(e: PointerEvent) {
    if (ringOff || e.target !== e.currentTarget) return;
    const r = root.getBoundingClientRect();
    centre = { x: r.left + 104, y: r.top + 104 };
    last = { x: e.clientX, y: e.clientY };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    e.preventDefault();
  }
  function move(e: PointerEvent) {
    if (!last) return;
    const to = { x: e.clientX, y: e.clientY };
    onRingDrag(ringAngleDelta(centre, last, to), { commit: false });
    last = to;
  }
  function up() {
    if (!last) return;
    last = null;
    onRingDrag(0, { commit: true });
  }
</script>

<div
  bind:this={root}
  class="dial arrange-ui"
  class:still={reducedMotion}
  role="group"
  aria-label={tr('dial.group')}
  style="left:{left}px;top:{top}px;width:{DIAL_SIZE.w}px;height:{DIAL_SIZE.h}px"
>
  <div
    class="ring"
    class:dim={ringOff}
    role="slider"
    tabindex="-1"
    aria-label={tr('dial.ring')}
    aria-valuemin={-180}
    aria-valuemax={180}
    aria-valuenow={0}
    aria-disabled={ringOff ? true : undefined}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
  ></div>
  {#each DIAL_ACTIONS as a (a)}
    {#each DIAL_LAYOUT[a] as r (r.x + ',' + r.y)}
      <button
        type="button"
        class:dim={isDisabledFor(a, selectedIsDancer)}
        style="left:{r.x}px;top:{r.y}px;width:{r.w}px;height:{r.h}px"
        aria-label={tr('dial.' + a)}
        aria-disabled={isDisabledFor(a, selectedIsDancer) ? true : undefined}
        onclick={() => press(a)}
      ><span aria-hidden="true">{SYMBOL[a]}</span></button>
    {/each}
  {/each}
</div>

<style>
  .dial {
    position: absolute;
    z-index: 3;
    touch-action: none;
    animation: dial-in 150ms ease-out;
  }
  .still,
  .still * {
    animation: none;
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .dial {
      animation: none;
    }
  }
  @keyframes dial-in {
    from {
      opacity: 0;
      transform: scale(0.9);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  .ring {
    position: absolute;
    left: 0;
    top: 0;
    width: 208px;
    height: 208px;
    border-radius: 50%;
    background: rgba(11, 10, 20, 0.7);
    border: 1px solid var(--accent);
    cursor: grab;
  }
  .dim {
    opacity: 0.4;
  }
  .ring.dim {
    cursor: not-allowed;
  }
  button {
    position: absolute;
    min-width: 44px;
    min-height: 44px;
    padding: 0;
    font: inherit;
    font-size: 1rem;
    color: var(--fg);
    background: rgba(21, 19, 42, 0.9);
    border: 1px solid var(--accent);
    border-radius: 8px;
    cursor: pointer;
  }
  button[aria-disabled='true'] {
    cursor: not-allowed;
  }
  button:focus-visible {
    outline: 2px solid var(--accent-hit);
  }
</style>
