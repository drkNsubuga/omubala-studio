<script lang="ts">
  import { onMount } from 'svelte';
  import type { Target } from '../instruments';
  import type { PresentationConfig } from '../motion';
  import type { PickerId } from '../picker';
  import { keyLabel } from '../keymap';
  import type { GrooveSample, StageHandle } from '../stage/scene';
  import type { DancerMode, DancerWho } from '../settings';
  import type { StageEvent } from '../view-mode';

  interface Props {
    /** Active instruments in Active_Set order; Targets already carry their keys. */
    groups: { pickerId: PickerId; targets: Target[] }[];
    presentation: PresentationConfig;
    onPlay: (id: string) => void;
    onRelease: (id: string) => void;
    /** Called once when the Stage cannot be created or its WebGL context is not restored. */
    onFail: (event: Extract<StageEvent, 'create-failed' | 'context-lost'>) => void;
    /** Targets held down by the keyboard (App owns key handling). */
    lit?: Record<string, boolean>;
    /** Dancer settings; assets load only when the mode is not off. */
    dancers?: { mode: DancerMode; who: DancerWho };
    batterySaver?: boolean;
    reducedMotion?: boolean;
    /** Read each rendered frame for the dancers and the Beat_Light. */
    grooveSource?: (() => GrooveSample) | null;
    /** Called once when dancers fail to load or build; the instruments stay playable. */
    onDancerFail?: () => void;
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
    reducedMotion = false,
    grooveSource = null,
    onDancerFail,
  }: Props = $props();

  const RESTORE_WAIT_MS = 3000;

  let host: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  let stage = $state.raw<StageHandle | null>(null);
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
        handle = m.createStage(canvas, { onPlay, onRelease, transparent: true, onDancerFail: () => onDancerFail?.() });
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
    stage?.setGrooveSource(grooveSource);
  });

  $effect(() => {
    stage?.setDancers({ mode: dancers.mode, who: dancers.who });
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

  function keydown(e: KeyboardEvent, id: string) {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      stage?.flash(id, true);
      onPlay(id);
    }
  }
  function keyup(e: KeyboardEvent, id: string) {
    if (e.key === 'Enter' || e.key === ' ') {
      stage?.flash(id, false);
      onRelease(id);
    }
  }
</script>

<div class="stage3d" bind:this={host} data-presentation={presentation.mode} role="group" aria-label="3D stage">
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
        aria-keyshortcuts={t.key ? keyLabel(t.key) : undefined}
        onkeydown={(e) => keydown(e, t.id)}
        onkeyup={(e) => keyup(e, t.id)}
      ></button>
    {/each}
  </div>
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
  .sr-only button:focus-visible {
    outline: 2px solid var(--accent-hit);
  }
</style>
