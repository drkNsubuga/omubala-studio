<script lang="ts">
  import { onMount } from 'svelte';
  import type { Target } from '../instruments';
  import type { PresentationConfig } from '../motion';
  import type { PickerId } from '../picker';
  import { keyLabel } from '../keymap';
  import { arrangeKeyAction, serialiseLayout, type Layout } from '../stage/arrange';
  import { buildCards, labelOr } from '../ui/cards';
  import { pickerEntries } from '../picker';
  import type { GrooveSample, StageHandle } from '../stage/scene';
  import type { DancerMode, DancerWho } from '../settings';
  import type { StageEvent } from '../view-mode';
  import type { QualityInput } from '../stage/quality';

  interface Props {
    /** Active instruments in Active_Set order; Targets already carry their keys. */
    groups: { pickerId: PickerId; targets: Target[] }[];
    presentation: PresentationConfig;
    onPlay: (id: string) => void;
    onRelease: (id: string) => void;
    /** Called once when the Stage cannot be created or its WebGL context is not restored. */
    onFail: (event: Extract<StageEvent, 'create-failed' | 'context-lost' | 'too-slow'>) => void;
    /** Targets held down by the keyboard (App owns key handling). */
    lit?: Record<string, boolean>;
    /** Dancer settings; assets load only when the mode is not off. */
    dancers?: { mode: DancerMode; who: DancerWho };
    batterySaver?: boolean;
    /** Device facts (tier, pixel ratio, saver, slow); the Stage scales its cost from them. */
    quality?: QualityInput;
    reducedMotion?: boolean;
    /** Read each rendered frame for the dancers and the Beat_Light. */
    grooveSource?: (() => GrooveSample) | null;
    /** Called once when dancers fail to load or build; the instruments stay playable. */
    onDancerFail?: () => void;
    /** Arrange mode on or off (Requirement 22). Bindable so App can switch it off. */
    arranging?: boolean;
    /** Saved placements and camera view. */
    layout?: Layout;
    /** Called after a committed move, rotation, orbit, zoom or reset. */
    onLayoutChange?: (layout: Layout) => void;
    tr?: (key: string) => string;
  }
  let {
    groups,
    presentation,
    onPlay,
    onRelease,
    onFail,
    lit = {},
    dancers = { mode: 'off', who: 'both' },
    batterySaver = false,
    quality,
    reducedMotion = false,
    grooveSource = null,
    onDancerFail,
    arranging = $bindable(false),
    layout,
    onLayoutChange,
    tr = (k: string) => k,
  }: Props = $props();

  const RESTORE_WAIT_MS = 3000;
  const labelKeys = new Map<string, string>(buildCards(pickerEntries([], [])).map((c) => [c.id, c.labelKey]));

  let host: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  let stage = $state.raw<StageHandle | null>(null);
  let lastLayout = '';
  let selectedId = $state<string | null>(null);
  let labels = $state.raw<{ id: string; text: string; x: number; y: number }[]>([]);

  const all = $derived(groups.flatMap((g) => g.targets));
  const keyed = $derived(new Map(all.filter((t) => t.key !== undefined).map((t) => [t.id, keyLabel(t) as string])));

  function refreshLabels() {
    if (!stage) return;
    labels = stage
      .labelPositions()
      .filter((p) => keyed.has(p.targetId))
      .map((p) => ({ id: p.targetId, text: keyed.get(p.targetId) as string, x: p.x, y: p.y }));
  }

  onMount(() => {
    let disposed = false;
    let handle: StageHandle | null = null;
    let lostTimer: ReturnType<typeof setTimeout> | undefined;
    const onLost = () => {
      lostTimer = setTimeout(() => onFail('context-lost'), RESTORE_WAIT_MS);
    };
    const onRestored = () => {
      clearTimeout(lostTimer);
      refreshLabels();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    const ro = new ResizeObserver(() => {
      if (!handle) return;
      handle.resize(host.clientWidth, host.clientHeight);
      refreshLabels();
    });

    // three.js stays in the lazy chunk (Requirement 1.1).
    import('../stage/scene')
      .then((m) => {
        if (disposed) return;
        handle = m.createStage(canvas, {
          onPlay,
          onRelease,
          transparent: true,
          quality,
          onTooSlow: () => onFail('too-slow'),
          onDancerFail: () => onDancerFail?.(),
          onRefit: () => queueMicrotask(refreshLabels),
          onLayoutChange: (l) => {
            lastLayout = serialiseLayout(l);
            onLayoutChange?.(l);
          },
        });
        handle.resize(host.clientWidth, host.clientHeight);
        stage = handle;
        ro.observe(host);
      })
      .catch(() => {
        if (!disposed) onFail('create-failed');
      });

    return () => {
      disposed = true;
      clearTimeout(lostTimer);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      handle?.dispose();
      stage = null;
    };
  });

  $effect(() => {
    if (!stage) return;
    stage.setInstruments(groups);
    refreshLabels();
  });

  $effect(() => {
    stage?.setPresentation(presentation);
  });

  $effect(() => {
    stage?.setReducedMotion(reducedMotion);
  });

  $effect(() => {
    stage?.setBatterySaver(batterySaver);
  });
  $effect(() => {
    if (quality) stage?.setQuality(quality);
  });

  $effect(() => {
    stage?.setGrooveSource(grooveSource);
  });

  $effect(() => {
    stage?.setDancers({ mode: dancers.mode, who: dancers.who });
  });

  // Saved layout is applied after the instruments exist; echoes of our own change are skipped.
  $effect(() => {
    if (!stage || !layout) return;
    const ser = serialiseLayout(layout);
    if (ser === lastLayout) return;
    lastLayout = ser;
    stage.setLayout(layout);
    refreshLabels();
  });

  $effect(() => {
    stage?.setArrangeMode(arranging);
    if (!arranging) selectedId = null;
    else syncSelected();
  });

  // Keyboard-driven press/release flashes.
  let prevLit = new Set<string>();
  $effect(() => {
    const now = new Set(Object.keys(lit).filter((id) => lit[id]));
    if (stage) {
      for (const id of now) if (!prevLit.has(id)) stage.flash(id, true);
      for (const id of prevLit) if (!now.has(id)) stage.flash(id, false);
    }
    prevLit = now;
  });

  const tb = (key: string, fb: string) => labelOr(tr, key, fb);
  const isDancer = $derived(!!selectedId && /^(male|female)-/.test(selectedId));
  const selectedLabel = $derived.by(() => {
    if (!selectedId) return '';
    if (isDancer) return tb(selectedId.startsWith('male') ? 'arrange.dancerMale' : 'arrange.dancerFemale', 'Dancer');
    const k = labelKeys.get(selectedId);
    return k ? tr(k) : selectedId;
  });
  function syncSelected() {
    selectedId = stage?.selected() ?? null;
  }

  function regionKey(e: KeyboardEvent) {
    if (!arranging || !stage || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = arrangeKeyAction(e.code, e.shiftKey);
    if (!a) return;
    if (a.type === 'exit') {
      e.preventDefault();
      arranging = false;
      return;
    }
    // Keys on the toolbar buttons keep their normal behaviour.
    if ((e.target as Element | null)?.closest?.('.arrange-ui')) return;
    if (a.type === 'cycle') {
      if (stage.selectNext(a.dir) === 'leave') {
        syncSelected();
        return; // no preventDefault: Tab leaves the Stage region
      }
    } else if (a.type === 'move') stage.moveSelected(a.dx, a.dz);
    else stage.rotateSelected(a.deg);
    e.preventDefault();
    syncSelected();
  }

  function keydown(e: KeyboardEvent, id: string) {
    if (arranging) return;
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      stage?.flash(id, true);
      onPlay(id);
    }
  }
  function keyup(e: KeyboardEvent, id: string) {
    if (arranging) return;
    if (e.key === 'Enter' || e.key === ' ') {
      stage?.flash(id, false);
      onRelease(id);
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  class="stage3d"
  bind:this={host}
  data-presentation={presentation.mode}
  role="group"
  aria-label="3D stage"
  tabindex="0"
  onkeydown={regionKey}
  onpointerup={() => queueMicrotask(syncSelected)}
>
  <canvas bind:this={canvas}></canvas>

  <div class="labels" aria-hidden="true">
    {#each labels as l (l.id)}
      <span class="key-label" style="left:{l.x}px;top:{l.y}px">{l.text}</span>
    {/each}
  </div>

  <div class="sr-only">
    {#each all as t (t.id)}
      <button
        type="button"
        aria-label={t.label}
        tabindex={arranging ? -1 : 0}
        aria-disabled={arranging ? true : undefined}
        aria-keyshortcuts={t.key ? keyLabel(t.key) : undefined}
        onkeydown={(e) => keydown(e, t.id)}
        onkeyup={(e) => keyup(e, t.id)}
      ></button>
    {/each}
  </div>

  {#if arranging}
    <div class="arrange-ui arrange-banner">
      <span>{tb('arrange.banner', 'Arrange mode: drag an instrument or dancer to move it')}</span>
      <button type="button" class="done" onclick={() => (arranging = false)}>{tb('arrange.done', 'Done')}</button>
    </div>
    <div class="arrange-ui arrange-bar">
      {#if selectedId}
        <p class="arrange-chip"><span aria-hidden="true">&#9679;</span> {selectedLabel}</p>
        <div class="arrange-buttons">
          {#if !isDancer}
            <button type="button" onclick={() => stage?.rotateSelected(-15)} aria-label={tb('arrange.rotateLeft', 'Rotate left')}>&#8634; {tb('arrange.rotateLeft', 'Rotate left')}</button>
            <button type="button" onclick={() => stage?.rotateSelected(15)} aria-label={tb('arrange.rotateRight', 'Rotate right')}>{tb('arrange.rotateRight', 'Rotate right')} &#8635;</button>
          {/if}
        </div>
      {:else}
        <p class="arrange-chip">{tb('arrange.pick', 'Tap or click an instrument or dancer')}</p>
      {/if}
      <p class="arrange-help">{tb('arrange.help', 'Drag to move. Right-drag, twist with two fingers, or use the buttons to rotate. Drag the background to look around. Scroll to zoom.')}</p>
      <button type="button" class="reset" onclick={() => stage?.resetLayout()}>{tb('arrange.reset', 'Reset layout')}</button>
    </div>
  {/if}
  <p class="sr-only" role="status" aria-live="polite">{arranging && selectedId ? tb('arrange.selected', 'Selected') + ': ' + selectedLabel : ''}</p>
</div>

<style>
  .stage3d {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: max(320px, 55vh);
    user-select: none;
    -webkit-user-select: none;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }
  .labels {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }
  .key-label {
    position: absolute;
    transform: translate(-50%, -100%);
    padding: 0 0.3rem;
    font-size: 0.75rem;
    line-height: 1.2rem;
    color: var(--fg);
    background: rgba(11, 10, 20, 0.7);
    border-radius: 4px;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .arrange-ui button {
    min-width: 44px;
    min-height: 44px;
    padding: 0 0.7rem;
    font: inherit;
    color: var(--fg);
    background: rgba(21, 19, 42, 0.85);
    border: 1px solid var(--accent);
    border-radius: 8px;
    cursor: pointer;
  }
  .arrange-ui button[aria-pressed='true'] {
    border-color: var(--accent-hit);
  }
  .arrange-banner {
    position: absolute;
    top: 0.35rem;
    left: 0.35rem;
    right: 0.35rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin: 0;
    padding: 0.3rem 0.6rem;
    font-size: 0.85rem;
    color: var(--fg);
    background: rgba(11, 10, 20, 0.75);
    border: 1px dashed var(--accent);
    border-radius: 8px;
    z-index: 2;
  }
  .arrange-banner .done {
    background: var(--accent-hit);
    color: #120e22;
    border-color: var(--accent-hit);
    font-weight: 600;
  }
  .arrange-chip {
    margin: 0;
    padding: 0.2rem 0.7rem;
    font-weight: 600;
    color: var(--fg);
    background: rgba(11, 10, 20, 0.85);
    border: 1px solid var(--accent-hit);
    border-radius: 999px;
  }
  .arrange-bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0.35rem;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3rem;
    pointer-events: none;
  }
  .arrange-bar > * {
    pointer-events: auto;
  }
  .arrange-help {
    margin: 0;
    padding: 0.1rem 0.5rem;
    max-width: 90%;
    font-size: 0.75rem;
    color: var(--fg);
    background: rgba(11, 10, 20, 0.7);
    border-radius: 4px;
  }
  .arrange-buttons {
    display: flex;
    gap: 0.4rem;
  }
  .stage3d:focus-visible {
    outline: 2px solid var(--accent-hit);
    outline-offset: -2px;
  }
  .sr-only button:focus-visible {
    outline: 2px solid var(--accent-hit);
  }
</style>
