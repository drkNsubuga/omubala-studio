<script lang="ts">
  import { dictionary, t } from '../i18n';
  import type { Session, SessionState } from '../session';
  import { BARS_CHOICES, BPM_MAX, BPM_MIN, EXPORT_REPEATS_CHOICES } from '../looper';
  interface Props {
    snap: SessionState;
    session: Pick<Session, 'setBpm' | 'setBars' | 'setQuantize' | 'setClick' | 'recordLayer' | 'toggleMute' | 'deleteLayer' | 'clearLayers' | 'exportMix'>;
    tr?: (key: string) => string;
  }
  let { snap, session, tr = (k: string) => t(dictionary, 'en', k) }: Props = $props();
  const lp = $derived(snap.loop);
  const busy = $derived(lp.exporting);
  const live = $derived(
    lp.exporting ? tr('loop.exporting')
    : lp.phase === 'countIn' ? `${tr('loop.countIn')}: ${snap.positionLabel}`
    : lp.phase === 'recording' ? tr('loop.recordingLayer')
    : snap.notice === 'loop.limit' ? tr('loop.limit') : '',
  );
  let repeats = $state(2);
</script>

<div class="loop-panel">
  <div class="field">
    <span id="lp-tempo">{tr('loop.tempo')}</span>
    <div class="stepper">
      <button type="button" aria-label={tr('loop.tempoDown')} disabled={lp.locked} onclick={() => session.setBpm(lp.bpm - 1)}>-</button>
      <input
        type="number"
        aria-labelledby="lp-tempo"
        min={BPM_MIN}
        max={BPM_MAX}
        step="1"
        value={lp.bpm}
        disabled={lp.locked}
        onchange={(e) => session.setBpm(Number((e.currentTarget as HTMLInputElement).value))}
      />
      <button type="button" aria-label={tr('loop.tempoUp')} disabled={lp.locked} onclick={() => session.setBpm(lp.bpm + 1)}>+</button>
    </div>
  </div>
  <label class="field">
    {tr('loop.bars')}
    <select value={lp.bars} disabled={lp.locked} onchange={(e) => session.setBars(Number((e.currentTarget as HTMLSelectElement).value))}>
      {#each BARS_CHOICES as b}<option value={b}>{b}</option>{/each}
    </select>
  </label>
  {#if lp.locked && !busy}<p class="note">{tr('loop.locked')}</p>{/if}
  <label class="field row">
    <input type="checkbox" checked={lp.click} disabled={busy} onchange={(e) => session.setClick((e.currentTarget as HTMLInputElement).checked)} />
    {tr('loop.click')}
  </label>
  <label class="field">
    {tr('loop.quantize')}
    <select value={lp.quantize} disabled={busy} onchange={(e) => session.setQuantize((e.currentTarget as HTMLSelectElement).value === '16' ? 16 : 'off')}>
      <option value="off">{tr('loop.quantize.off')}</option>
      <option value="16">{tr('loop.quantize.16')}</option>
    </select>
  </label>
  <button type="button" disabled={busy} onclick={() => session.recordLayer()}>{tr('loop.recordLayer')}</button>
  {#if lp.layers.length === 0}
    <p class="note">{tr('loop.noLayers')}</p>
  {:else}
    <ul>
      {#each lp.layers as l, i (l.id)}
        <li>
          <span>{tr('loop.layer')} {i + 1}, {l.eventCount / 2 | 0} {tr('loop.events')}</span>
          <button type="button" aria-pressed={l.muted} aria-label="{tr(l.muted ? 'loop.unmute' : 'loop.mute')} {tr('loop.layer')} {i + 1}" disabled={busy} onclick={() => session.toggleMute(l.id)}>{tr(l.muted ? 'loop.unmute' : 'loop.mute')}</button>
          <button type="button" aria-label="{tr('loop.delete')} {tr('loop.layer')} {i + 1}" disabled={busy} onclick={() => session.deleteLayer(l.id)}>{tr('loop.delete')}</button>
        </li>
      {/each}
    </ul>
    <button type="button" disabled={busy} onclick={() => session.clearLayers()}>{tr('loop.clear')}</button>
    <div class="field row">
      <label class="field">
        {tr('loop.repeats')}
        <select bind:value={repeats} disabled={busy}>
          {#each EXPORT_REPEATS_CHOICES as r}<option value={r}>{r}</option>{/each}
        </select>
      </label>
      <button type="button" disabled={busy || lp.layers.every((l) => l.muted)} onclick={() => session.exportMix(Number(repeats))}>{tr('loop.export')}</button>
    </div>
  {/if}
  <p class="live" role="status" aria-live="polite">{live}</p>
</div>

<style>
  .loop-panel { display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.9rem; }
  .field { display: flex; flex-direction: column; gap: 0.2rem; }
  .field.row { flex-direction: row; align-items: center; gap: 0.5rem; }
  .stepper { display: flex; gap: 0.3rem; }
  .stepper input { flex: 1 1 auto; min-width: 0; text-align: center; }
  input[type='number'], select, button {
    min-height: 44px;
    border-radius: 8px;
    border: 1px solid #6b5bd2;
    background: #1b1530;
    color: #f2eefc;
    font: inherit;
    padding: 0 0.6rem;
  }
  input[type='checkbox'] { width: 44px; height: 44px; }
  button { min-width: 44px; }
  button:disabled, input:disabled, select:disabled { opacity: 0.5; }
  button[aria-pressed='true'] { border-color: #ffd166; }
  button:focus-visible, select:focus-visible, input:focus-visible { outline: 3px solid #ffd166; outline-offset: 2px; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; }
  li { display: flex; align-items: center; gap: 0.3rem; }
  li span { flex: 1 1 auto; min-width: 0; }
  .note, .live { margin: 0; font-size: 0.8rem; }
  .live:empty { display: none; }
</style>
