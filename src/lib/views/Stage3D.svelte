<script lang="ts">
  import { onMount } from 'svelte';
  import type { Target } from '../instruments';
  import type { PresentationConfig } from '../motion';
  import type { PickerId } from '../picker';
  import { keyLabel } from '../keymap';
  import ArrangeDial from './ArrangeDial.svelte';
  import { DIAL_SIZE, placeDial, type DialAction } from '../stage/dial';
  import { layoutLabels, type StickerPlacement } from '../stage/label-layout';
  import { noteName, type NotationMode } from '../stage/notation';
  import { isSmallScreen, MIN_TOUCH_PX } from '../stage/small-screen';
  import { arrangeKeyAction, serialiseLayout, type Layout } from '../stage/arrange';
  import { buildCards } from '../ui/cards';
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
    /** Show note names and symbols on the instruments. */
    notation?: NotationMode;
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
    notation = 'letters',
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
  let stickers = $state.raw<StickerPlacement[]>([]);
  let showHelp = $state(false);
  let dialPos = $state.raw({ x: 0, y: 0 });
  let dialScale = $state(1);
  // Keyboard key guides are shown whenever a mouse or trackpad is the main pointer (non-touch screens).
  const likelyKeyboardNow = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  let needsAssist = $state(false);

  const all = $derived(groups.flatMap((g) => g.targets));
  const keyed = $derived(new Map(all.filter((t) => t.key !== undefined).map((t) => [t.id, keyLabel(t) as string])));

  const byId = $derived(new Map(all.map((t) => [t.id, t])));

  function refreshLabels() {
    if (!stage || !host) return;
    const { targets, selected } = stage.labelRects();
    const likelyKeyboard = likelyKeyboardNow;
    stickers = layoutLabels(
      targets.map((p) => {
        const t = byId.get(p.targetId);
        return { targetId: p.targetId, freqHz: t?.freqHz, zone: t?.zone, key: t?.key, rect: p.rect };
      }),
      { likelyKeyboard, keyLabelOf: (id) => keyed.get(id), mode: notation },
    );
    const w = host.clientWidth;
    const h = host.clientHeight;
    // The dial shrinks on small stages (never below 70%) and keeps clear of the Arrange tag at the top.
    dialScale = Math.max(0.7, Math.min(1, (Math.min(w, h) * 0.55) / DIAL_SIZE.w));
    const size = { w: DIAL_SIZE.w * dialScale, h: DIAL_SIZE.h * dialScale };
    const top = 48;
    const r = placeDial({ x: 4, y: top, w: w - 8, h: h - top - 4 }, size, selected ?? { x: -1e4, y: -1e4, w: 0, h: 0 });
    dialPos = { x: r.x, y: r.y };
    needsAssist = isSmallScreen(w) && targets.some((p) => Math.min(p.rect.w, p.rect.h) < MIN_TOUCH_PX);
  }

  function noteOf(t: Target): string | null {
    return t.zone === 'shaker' ? null : noteName(t.freqHz);
  }

  function dialAction(a: DialAction) {
    if (!stage) return;
    if (a === 'done') {
      arranging = false;
      return;
    }
    stage.applyDialAction(a);
    syncSelected();
    refreshLabels();
  }
  function ringDrag(deg: number, o: { commit: boolean }) {
    stage?.rotateBy(deg, o);
    if (o.commit) refreshLabels();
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
    void notation;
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

  const isDancer = $derived(!!selectedId && /^(male|female)-/.test(selectedId));
  const selectedLabel = $derived.by(() => {
    if (!selectedId) return '';
    if (isDancer) return tr(selectedId.startsWith('male') ? 'arrange.dancerMale' : 'arrange.dancerFemale');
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
  aria-label={tr('stage.label')}
  tabindex="0"
  onkeydown={regionKey}
  onpointerup={() => queueMicrotask(syncSelected)}
>
  <canvas bind:this={canvas}></canvas>

  {#if notation !== 'off' || likelyKeyboardNow}<div class="stickers" aria-hidden="true">
    {#each stickers as s (s.targetIds.join('|'))}
      <span class="sticker" style="left:{s.rect.x}px;top:{s.rect.y}px;width:{s.rect.w}px;height:{s.rect.h}px;font-size:{s.fontPx}px"
        >{s.text}{#if s.keyBadge}<span class="badge" style="font-size:{s.keyBadgeFontPx}px">{s.keyBadge}</span>{/if}</span
      >
    {/each}
  </div>{/if}

  <div class="sr-only">
    {#each all as t (t.id)}
      <button
        type="button"
        aria-label={noteOf(t) ? t.label + ', ' + noteOf(t) + ' (' + tr('note.tbc') + ')' : t.label}
        tabindex={arranging ? -1 : 0}
        aria-disabled={arranging ? true : undefined}
        aria-keyshortcuts={t.key ? keyLabel(t.key) : undefined}
        onkeydown={(e) => keydown(e, t.id)}
        onkeyup={(e) => keyup(e, t.id)}
      ></button>
    {/each}
  </div>

  {#if needsAssist}
    <button type="button" class="assist" onclick={() => { stage?.zoomAssist(); refreshLabels(); }}>{tr('zoomAssist.button')}</button>
  {/if}

  {#if arranging}
    <div class="arrange-ui arrange-tag">
      <span class="dot" aria-hidden="true"></span>
      <span>{tr('arrange.mode')}</span>
      {#if selectedId}<span class="sel">· {selectedLabel}</span>{/if}
      <button type="button" class="info" aria-label={tr('arrange.info')} title={tr('arrange.info')} aria-expanded={showHelp} onclick={() => (showHelp = !showHelp)}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
      </button>
    </div>
    {#if showHelp}
      <p class="arrange-ui arrange-help" role="note">{selectedId ? '' : tr('arrange.pick') + ' '}{tr('arrange.help')}</p>
    {/if}
    <ArrangeDial
      left={dialPos.x}
      top={dialPos.y}
      scale={dialScale}
      selectedIsDancer={isDancer}
      {reducedMotion}
      {tr}
      onAction={dialAction}
      onRingDrag={ringDrag}
    />
  {/if}
  <p class="sr-only" role="status" aria-live="polite">{arranging && selectedId ? tr('arrange.selected') + ': ' + selectedLabel : ''}</p>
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
  .stickers {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }
  .sticker {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.2em;
    pointer-events: none;
    line-height: 1;
    color: var(--fg);
    text-shadow: 0 0 3px rgba(11, 10, 20, 0.9);
    white-space: nowrap;
  }
  .badge {
    padding: 0 0.25em;
    background: rgba(11, 10, 20, 0.7);
    border-radius: 3px;
  }
  .assist {
    position: absolute;
    right: 0.35rem;
    top: 0.35rem;
    z-index: 2;
    min-width: 44px;
    min-height: 44px;
    padding: 0 0.7rem;
    font: inherit;
    color: var(--fg);
    background: rgba(21, 19, 42, 0.85);
    border: 1px solid var(--accent);
    border-radius: 8px;
    cursor: pointer;
  }  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* Minimal mode tag with an info button; help opens on demand. */
  .arrange-tag {
    position: absolute;
    top: 0.5rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 3;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    max-width: calc(100% - 1rem);
    padding: 0 0.15rem 0 0.75rem;
    font-size: 0.8rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: var(--fg);
    background: rgba(11, 10, 20, 0.62);
    border: 1px solid rgba(126, 224, 195, 0.45);
    border-radius: 999px;
    backdrop-filter: blur(6px);
    white-space: nowrap;
  }
  .arrange-tag .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 6px var(--accent); }
  .arrange-tag .sel { overflow: hidden; text-overflow: ellipsis; font-weight: 400; color: var(--fg-dim); }
  .arrange-tag .info {
    display: grid;
    place-items: center;
    min-width: 44px;
    min-height: 36px;
    padding: 0 10px;
    color: var(--accent);
    background: transparent;
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }
  .arrange-tag .info svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  .arrange-tag .info:focus-visible { outline: 2px solid var(--accent-hit); }
  .arrange-help {
    position: absolute;
    top: 3rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 3;
    width: min(22rem, calc(100% - 1rem));
    margin: 0;
    padding: 0.6rem 0.8rem;
    font-size: 0.8rem;
    line-height: 1.4;
    color: var(--fg);
    background: rgba(11, 10, 20, 0.85);
    border: 1px solid rgba(126, 224, 195, 0.35);
    border-radius: 12px;
  }  .stage3d:focus-visible {
    outline: 2px solid var(--accent-hit);
    outline-offset: -2px;
  }
  .sr-only button:focus-visible {
    outline: 2px solid var(--accent-hit);
  }
</style>
