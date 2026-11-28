<script lang="ts">
  import { dictionary, t } from '../i18n';
  import type { Session, SessionState } from '../session';
  import TakePanel from './TakePanel.svelte';
  import LoopPanel from './LoopPanel.svelte';
  import SongPanel from './SongPanel.svelte';
  interface Props {
    snap: SessionState;
    session: Pick<Session, 'record' | 'toggle' | 'stop' | 'setSource' | 'selectTake' | 'shareTake' | 'downloadTake' | 'setBpm' | 'setBars' | 'setQuantize' | 'setClick' | 'recordLayer' | 'toggleMute' | 'deleteLayer' | 'clearLayers' | 'exportMix' | 'songAddTake' | 'songAddLoop' | 'songRemove' | 'songMove' | 'songRepeats' | 'exportSong'>;
    compact?: boolean;
    reducedMotion?: boolean;
    tr?: (key: string) => string;
  }
  let { snap, session, compact = false, reducedMotion = false, tr = (k: string) => t(dictionary, 'en', k) }: Props = $props();
  let open = $state(false);
  const recording = $derived(snap.mode === 'recording');
  const playing = $derived(snap.mode === 'playing');
  const take = $derived(snap.takes.find((t) => t.id === snap.currentTakeId));
  const progress = $derived(
    snap.source === 'take' && take && take.durationMs > 0 ? Math.min(1, snap.positionMs / take.durationMs) : 0,
  );
  // Once a take has been recorded, Download sits in the main row so it can be saved without opening More.
  const canDownload = $derived(!!take?.hasBlob && !recording && !snap.loop.exporting);
  const status = $derived(snap.notice ? tr(snap.notice) : '');
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      open = false;
      e.stopPropagation();
    }
  }
  // Play only appears once there is something to play for the chosen source.
  const canPlay = $derived(
    snap.mode !== 'idle' ||
      (snap.source === 'take' ? snap.takes.length > 0 : snap.source === 'loop' ? snap.loop.layers.length > 0 : snap.song.clips.length > 0),
  );
  function pick(s: 'take' | 'loop' | 'song') {
    session.setSource(s);
  }
</script>

<div class="record-bar" class:compact role="group" aria-label={tr('transport.group')} onkeydown={onKey}>
  {#if open}
    <div class="more" id="transport-more" class:overlay={compact}>
      <div role="tablist" aria-label={tr('source.label')} class="tabs">
        <button type="button" role="tab" id="tab-take" aria-selected={snap.source === 'take'} aria-controls="panel-source" onclick={() => pick('take')}>{tr('source.take')}</button>
        <button type="button" role="tab" id="tab-loop" aria-selected={snap.source === 'loop'} aria-controls="panel-source" onclick={() => pick('loop')}>{tr('source.loop')}</button>
        <button type="button" role="tab" id="tab-song" aria-selected={snap.source === 'song'} aria-controls="panel-source" onclick={() => pick('song')}>{tr('source.song')}</button>
      </div>
      <div role="tabpanel" id="panel-source" aria-labelledby={'tab-' + snap.source}>
        {#if snap.source === 'take'}
          <TakePanel {snap} {session} {tr} />
        {:else if snap.source === 'loop'}
          <LoopPanel {snap} {session} {tr} />
        {:else}
          <SongPanel {snap} {session} {tr} />
        {/if}
      </div>
    </div>
  {/if}
  <div class="row">
    <button type="button" class="rec" aria-pressed={recording} title={recording ? tr('transport.recordStop') : tr('transport.record')} onclick={() => (recording ? session.stop() : session.record())}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {#if recording}<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />{:else}<circle cx="12" cy="12" r="6.5" fill="currentColor" />{/if}
      </svg>
      <span class="lbl">{recording ? tr('transport.recordStop') : tr('transport.record')}</span>
    </button>
    {#if canPlay}
    <button
      type="button"
      aria-pressed={playing}
      title={playing ? tr('transport.pause') : tr('transport.play')}
      disabled={recording || snap.loop.exporting}
      onclick={() => session.toggle()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {#if playing}<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />{:else}<path d="M8 5v14l11-7z" fill="currentColor" />{/if}
      </svg>
      <span class="lbl">{playing ? tr('transport.pause') : tr('transport.play')}</span>
    </button>
    {/if}
    <button type="button" title={tr('transport.stop')} onclick={() => session.stop()} disabled={snap.mode === 'idle' && !snap.loop.exporting}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" /></svg>
      <span class="lbl">{tr('transport.stop')}</span>
    </button>
    {#if canDownload}
      <button type="button" class="dl" title={tr('take.download')} aria-label={tr('take.download')} onclick={() => session.downloadTake()}>
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M11 4h2v8.2l3-3 1.4 1.4L12 16.1l-5.4-5.5L8 9.2l3 3zM5 18h14v2H5z" fill="currentColor" /></svg>
        <span class="lbl">{tr('ui.download')}</span>
      </button>
    {/if}
    <button type="button" aria-expanded={open} aria-controls="transport-more" title={tr('transport.more')} onclick={() => (open = !open)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="5.5" cy="12" r="1.9" fill="currentColor" /><circle cx="12" cy="12" r="1.9" fill="currentColor" /><circle cx="18.5" cy="12" r="1.9" fill="currentColor" /></svg>
      <span class="lbl">{tr('transport.more')}</span>
    </button>
    <span class="pos" role="timer" aria-label={tr('transport.position')}>{snap.positionLabel}</span>
    <span class="status" role="status" aria-live="polite" title={status}>{status}</span>
  </div>  {#if !reducedMotion && snap.source === 'take'}
    <div class="progress" aria-hidden="true"><div style:width="{progress * 100}%"></div></div>
  {/if}
</div>

<style>
  .record-bar {
    position: relative;
    min-width: 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
  .row {
    display: flex;
    flex-wrap: nowrap;
    gap: 0.35rem;
    align-items: center;
    min-width: 0;
  }
  button {
    flex: 1 1 auto;
    min-width: 44px;
    min-height: 44px;
    padding: 0 0.6rem;
    white-space: nowrap;
    border-radius: 8px;
    border: 1px solid #6b5bd2;
    background: #1b1530;
    color: #f2eefc;
    font: inherit;
  }
  button:focus-visible {
    outline: 3px solid #ffd166;
    outline-offset: 2px;
  }
  button:disabled {
    opacity: 0.5;
  }
  button[aria-pressed='true'],
  button[aria-selected='true'] {
    border-color: #ffd166;
  }
  .rec[aria-pressed='true'] {
    background: #7a1f3d;
  }
  .pos {
    flex: 0 0 auto;
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .status {
    flex: 0 1 auto;
    min-width: 0;
    font-size: 0.8rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status:empty {
    display: none;
  }
  .more {
    background: #120e22;
    border: 1px solid #6b5bd2;
    border-radius: 8px;
    padding: 0.4rem;
    margin-bottom: 0.35rem;
  }
  .more.overlay {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 100%;
    max-height: 60dvh;
    overflow: auto;
    z-index: 5;
  }
  .tabs {
    display: flex;
    gap: 0.35rem;
    margin-bottom: 0.35rem;
  }
  .progress {
    height: 3px;
    background: #2a2240;
    margin-top: 2px;
  }
  .progress > div {
    height: 100%;
    background: #ffd166;
  }
  button { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; }
  button svg { width: 1.35rem; height: 1.35rem; flex: none; }
  /* Narrow screens: icons only. The words stay for screen readers and show as a tooltip. */
  .compact .lbl,
  .record-bar:has(.row) .lbl.hide-narrow {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .compact .pos { font-size: 0.7rem; max-width: 4.6rem; overflow: hidden; text-overflow: ellipsis; }
  /* The one-line message would push the icons: on narrow screens it becomes a small pill above the bar. */
  .compact .status {
    position: absolute;
    left: 0.25rem;
    bottom: calc(100% + 0.25rem);
    max-width: calc(100% - 0.5rem);
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    background: var(--bg-elev);
    border: 1px solid var(--accent-hit);
    white-space: normal;
    z-index: 4;
  }
  .compact .status:empty { display: none; }
  .more { max-width: 100%; }
</style>
