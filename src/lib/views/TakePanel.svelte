<script lang="ts">
  import { dictionary, t } from '../i18n';
  import type { Session, SessionState } from '../session';
  interface Props {
    snap: SessionState;
    session: Pick<Session, 'selectTake' | 'shareTake' | 'downloadTake'>;
    tr?: (key: string) => string;
  }
  let { snap, session, tr = (k: string) => t(dictionary, 'en', k) }: Props = $props();
  const fmt = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const current = $derived(snap.takes.find((t) => t.id === snap.currentTakeId));
  const noBlob = $derived(!current?.hasBlob || snap.mode === 'recording');
</script>

<div class="take-panel">
  {#if snap.takes.length === 0}
    <p>{tr('take.none')}</p>
  {:else}
    <label>
      {tr('take.select')}
      <select
        value={snap.currentTakeId ?? ''}
        disabled={snap.mode !== 'idle'}
        onchange={(e) => session.selectTake(Number((e.currentTarget as HTMLSelectElement).value))}
      >
        {#each snap.takes as t, i (t.id)}
          <option value={t.id}>{tr('take.label')} {i + 1}, {fmt(t.durationMs)}</option>
        {/each}
      </select>
    </label>
    <div class="actions">
      <button type="button" disabled={noBlob} onclick={() => session.shareTake()}>{tr('take.share')}</button>
      <button type="button" disabled={noBlob} onclick={() => session.downloadTake()}>{tr('take.download')}</button>
    </div>
  {/if}
</div>

<style>
  .take-panel { display: flex; flex-direction: column; gap: 0.4rem; }
  p { margin: 0; font-size: 0.9rem; }
  label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.9rem; }
  select, button {
    min-height: 44px;
    border-radius: 8px;
    border: 1px solid #6b5bd2;
    background: #1b1530;
    color: #f2eefc;
    font: inherit;
    padding: 0 0.6rem;
  }
  button:disabled { opacity: 0.5; }
  .actions { display: flex; gap: 0.35rem; }
  .actions button { flex: 1 1 0; }
  button:focus-visible, select:focus-visible { outline: 3px solid #ffd166; outline-offset: 2px; }
</style>
