<script lang="ts">
  import type { Session, SessionState } from '../session';
  import TakePanel from './TakePanel.svelte';
  import LoopPanel from './LoopPanel.svelte';
  interface Props {
    snap: SessionState;
    session: Pick<Session, 'record' | 'toggle' | 'stop' | 'setSource' | 'selectTake' | 'shareTake' | 'downloadTake' | 'setBpm' | 'setBars' | 'setQuantize' | 'setClick' | 'recordLayer' | 'toggleMute' | 'deleteLayer' | 'clearLayers' | 'exportMix'>;
    compact?: boolean;
    reducedMotion?: boolean;
    tr: (key: string) => string;
  }
  let { snap, session, compact = false, reducedMotion = false, tr }: Props = $props();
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
  function pick(s: 'take' | 'loop') {
    session.setSource(s);
  }
</script>

<div class="record-bar" class:compact role="group" aria-label={tr('transport.group')} onkeydown={onKey}>
  {#if open}
    <div class="more" id="transport-more" class:overlay={compact}>
      <div role="tablist" aria-label={tr('source.label')} class="tabs">
        <button type="button" role="tab" id="tab-take" aria-selected={snap.source === 'take'} aria-controls="panel-source" onclick={() => pick('take')}>{tr('source.take')}</button>
        <button type="button" role="tab" id="tab-loop" aria-selected={snap.source === 'loop'} aria-controls="panel-source" onclick={() => pick('loop')}>{tr('source.loop')}</button>
      </div>
      <div role="tabpanel" id="panel-source" aria-labelledby={snap.source === 'take' ? 'tab-take' : 'tab-loop'}>
        {#if snap.source === 'take'}
          <TakePanel {snap} {session} {tr} />
        {:else}
          <LoopPanel {snap} {session} {tr} />
        {/if}
      </div>
    </div>
  {/if}
  <div class="row">
    <button type="button" class="rec" aria-pressed={recording} onclick={() => (recording ? session.stop() : session.record())}>
      {recording ? tr('transport.recordStop') : tr('transport.record')}
    </button>
    <button
      type="button"
      aria-pressed={playing}
      disabled={recording || snap.loop.exporting}
      onclick={() => session.toggle()}
    >
      {playing ? tr('transport.pause') : tr('transport.play')}
    </button>
    <button type="button" onclick={() => session.stop()} disabled={snap.mode === 'idle' && !snap.loop.exporting}>{tr('transport.stop')}</button>
    {#if canDownload}
      <button type="button" class="dl" aria-label={tr('take.download')} onclick={() => session.downloadTake()}>{tr('ui.download')}</button>
    {/if}
    <button type="button" aria-expanded={open} aria-controls="transport-more" onclick={() => (open = !open)}>{tr('transport.more')}</button>
    <span class="pos" role="timer" aria-label={tr('transport.position')}>{snap.positionLabel}</span>
    <span class="status" role="status" aria-live="polite" title={status}>{status}</span>
  </div>
  {#if !reducedMotion && snap.source === 'take'}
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
</style>
