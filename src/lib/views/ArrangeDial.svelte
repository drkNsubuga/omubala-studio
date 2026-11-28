<script lang="ts">
  import { DIAL_ACTIONS, DIAL_CENTRE, DIAL_LAYOUT, DIAL_SIZE, isDisabledFor, ringAngleDelta, type DialAction } from '../stage/dial';

  interface Props {
    left: number;
    top: number;
    /** Size factor for small stages (0.7..1). */
    scale?: number;
    selectedIsDancer?: boolean;
    reducedMotion?: boolean;
    tr?: (key: string) => string;
    onAction: (action: DialAction) => void;
    onRingDrag: (deltaDeg: number, opts: { commit: boolean }) => void;
  }
  let { left, top, scale = 1, selectedIsDancer = false, reducedMotion = false, tr = (k: string) => k, onAction, onRingDrag }: Props = $props();

  // Line icons on a 24 x 24 grid (generic UI glyphs, no cultural content).
  const ICON: Record<DialAction, string> = {
    'move-up': 'M12 5v14M6 11l6-6 6 6',
    'move-down': 'M12 19V5M6 13l6 6 6-6',
    'move-left': 'M5 12h14M11 6l-6 6 6 6',
    'move-right': 'M19 12H5M13 6l6 6-6 6',
    'rotate-left': 'M4 9a8 8 0 1 1 1 7M4 4v5h5',
    'rotate-right': 'M20 9a8 8 0 1 0-1 7M20 4v5h-5',
    'zoom-in': 'M10.5 5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM15 15l5 5M8 10.5h5M10.5 8v5',
    'zoom-out': 'M10.5 5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM15 15l5 5M8 10.5h5',
    'orbit-up': 'M3 12c0 2.5 4 4.5 9 4.5s9-2 9-4.5M12 4v8M9 7l3-3 3 3',
    'orbit-down': 'M3 12c0-2.5 4-4.5 9-4.5s9 2 9 4.5M12 20v-8M9 17l3 3 3-3',
    'orbit-left': 'M12 3c-2.5 0-4.5 4-4.5 9s2 9 4.5 9M4 12h8M7 9l-3 3 3 3',
    'orbit-right': 'M12 3c2.5 0 4.5 4 4.5 9s-2 9-4.5 9M20 12h-8M17 9l3 3-3 3',
    'select-next': 'M7 6l6 6-6 6M17 6v12',
    'select-previous': 'M17 6l-6 6 6 6M7 6v12',
    'reset-layout': 'M5 12a7 7 0 1 0 2-5M5 4v4h4',
    done: 'M5 12.5l4.5 4.5L19 7.5',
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
    centre = { x: r.left + DIAL_CENTRE.x * scale, y: r.top + DIAL_CENTRE.y * scale };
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
  style="left:{left}px;top:{top}px;width:{DIAL_SIZE.w}px;height:{DIAL_SIZE.h}px;--s:{scale}"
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
  <div class="hub" class:dim={ringOff} aria-hidden="true">
    <svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1-9 9M12 3l-2.5-2M12 3l-2.5 2" /></svg>
  </div>
  {#each DIAL_ACTIONS as a (a)}
    {#each DIAL_LAYOUT[a] as r (r.x + ',' + r.y)}
      <button
        type="button"
        class:dim={isDisabledFor(a, selectedIsDancer)}
        style="left:{r.x}px;top:{r.y}px;width:{r.w}px;height:{r.h}px"
        aria-label={tr('dial.' + a)}
        aria-disabled={isDisabledFor(a, selectedIsDancer) ? true : undefined}
        onclick={() => press(a)}
        title={tr('dial.' + a)}
        class:pad={a.startsWith('move-')}
        class:primary={a === 'done'}
      ><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={ICON[a]} /></svg></button>
    {/each}
  {/each}
</div>

<style>
  .dial {
    position: absolute;
    z-index: 3;
    touch-action: none;
    transform: scale(var(--s, 1));
    transform-origin: 0 0;
    animation: dial-in 160ms ease-out;
  }
  .still,
  .still * {
    animation: none;
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .dial,
    .dial * {
      animation: none;
      transition: none;
    }
  }
  @keyframes dial-in {
    from { opacity: 0; transform: scale(calc(var(--s, 1) * 0.92)); }
    to { opacity: 1; transform: scale(var(--s, 1)); }
  }
  /* One glassy disc; dragging anywhere on it (not on a button) turns the selected item. */
  .ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background:
      radial-gradient(circle at 50% 50%, rgba(126, 224, 195, 0.08) 0 30%, transparent 31%),
      radial-gradient(circle at 50% 50%, transparent 0 58%, rgba(126, 224, 195, 0.1) 59% 61%, transparent 62%),
      rgba(11, 10, 20, 0.62);
    border: 1px solid rgba(126, 224, 195, 0.45);
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(6px);
    cursor: grab;
  }
  .ring:active { cursor: grabbing; }
  .hub {
    position: absolute;
    left: calc(50% - 14px);
    top: calc(50% - 14px);
    width: 28px;
    height: 28px;
    pointer-events: none;
    color: var(--accent);
    opacity: 0.55;
  }
  .hub svg, button svg {
    width: 100%;
    height: 100%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .dim { opacity: 0.32; }
  .ring.dim { cursor: not-allowed; }
  button {
    position: absolute;
    display: grid;
    place-items: center;
    min-width: 44px;
    min-height: 44px;
    padding: 11px;
    color: var(--fg);
    background: transparent;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
    transition: background-color 120ms ease-out, color 120ms ease-out;
  }
  button:hover:not([aria-disabled='true']) { background: rgba(126, 224, 195, 0.14); color: var(--accent); }
  button:active:not([aria-disabled='true']) { background: rgba(126, 224, 195, 0.26); }
  button.pad { color: var(--accent); }
  button.primary { color: var(--accent-hit); }
  button[aria-disabled='true'] { cursor: not-allowed; }
  button:focus-visible { outline: 2px solid var(--accent-hit); outline-offset: -2px; }
</style>