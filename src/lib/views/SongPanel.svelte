<script lang="ts">
  import { dictionary, t } from '../i18n';
  import type { Session, SessionState } from '../session';
  import { MAX_REPEATS } from '../song';
  interface Props {
    snap: SessionState;
    session: Pick<Session, 'songAddTake' | 'songAddLoop' | 'songRemove' | 'songMove' | 'songRepeats' | 'exportSong'>;
    tr?: (key: string) => string;
  }
  let { snap, session, tr = (k: string) => t(dictionary, 'en', k) }: Props = $props();
  const fmt = (ms: number) => {
    const s = Math.round(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const takeNo = (id?: number) => snap.takes.findIndex((x) => x.id === id) + 1;
  const total = $derived(Math.max(1, snap.song.durationMs));
  const playhead = $derived(snap.source === 'song' && snap.mode !== 'idle' ? Math.min(1, snap.positionMs / total) : 0);
  const busy = $derived(snap.mode === 'recording' || snap.song.exporting);
  const hasLoop = $derived(snap.loop.layers.some((l) => !l.muted && l.eventCount > 0));
  let pickTake = $state<number | null>(null);
  $effect(() => {
    if (pickTake === null && snap.takes.length) pickTake = snap.takes[snap.takes.length - 1].id;
  });
  const label = (c: SessionState['song']['clips'][number]) =>
    c.kind === 'loop' ? tr('song.loop') : `${tr('take.label')} ${takeNo(c.takeId)}`;
</script>

<div class="song">
  <p class="hint">{tr('song.hint')}</p>
  <!-- Timeline: one block per clip, width by length. -->
  <div class="timeline" role="list" aria-label={tr('song.timeline')}>
    {#each snap.song.clips as c (c.id)}
      <div class="clip {c.kind}" role="listitem" style:flex-grow={c.durMs}>
        <span class="name">{label(c)}</span>
        <span class="len">×{c.repeats} · {fmt(c.durMs)}</span>
      </div>
    {:else}
      <p class="empty">{tr('song.empty')}</p>
    {/each}
    {#if playhead > 0}<span class="head" style:left="{playhead * 100}%" aria-hidden="true"></span>{/if}
  </div>
  <p class="total">{tr('song.total')} {fmt(snap.song.durationMs)}</p>

  <div class="add">
    {#if snap.takes.length}
      <select aria-label={tr('take.select')} bind:value={pickTake} disabled={busy}>
        {#each snap.takes as tk, i (tk.id)}<option value={tk.id}>{tr('take.label')} {i + 1}</option>{/each}
      </select>
      <button type="button" disabled={busy || pickTake === null} onclick={() => pickTake !== null && session.songAddTake(pickTake)}>{tr('song.addTake')}</button>
    {/if}
    <button type="button" disabled={busy || !hasLoop} onclick={() => session.songAddLoop()}>{tr('song.addLoop')}</button>
  </div>

  {#if snap.song.clips.length}
    <ol class="list">
      {#each snap.song.clips as c, i (c.id)}
        <li>
          <span class="n">{i + 1}. {label(c)}</span>
          <button type="button" aria-label={tr('song.earlier')} title={tr('song.earlier')} disabled={busy || i === 0} onclick={() => session.songMove(c.id, -1)}>↑</button>
          <button type="button" aria-label={tr('song.later')} title={tr('song.later')} disabled={busy || i === snap.song.clips.length - 1} onclick={() => session.songMove(c.id, 1)}>↓</button>
          <button type="button" aria-label={tr('song.fewer')} title={tr('song.fewer')} disabled={busy || c.repeats <= 1} onclick={() => session.songRepeats(c.id, c.repeats - 1)}>−</button>
          <span class="rep">×{c.repeats}</span>
          <button type="button" aria-label={tr('song.more')} title={tr('song.more')} disabled={busy || c.repeats >= MAX_REPEATS} onclick={() => session.songRepeats(c.id, c.repeats + 1)}>+</button>
          <button type="button" aria-label={tr('song.remove')} title={tr('song.remove')} disabled={busy} onclick={() => session.songRemove(c.id)}>✕</button>
        </li>
      {/each}
    </ol>
    <button type="button" class="export" disabled={busy} onclick={() => session.exportSong()}>{snap.song.exporting ? tr('loop.exporting') : tr('song.export')}</button>
  {/if}
</div>

<style>
  .song { display: grid; gap: 0.5rem; font-size: 0.85rem; }
  .hint, .total, .empty { margin: 0; color: var(--fg-dim); }
  .timeline { position: relative; display: flex; gap: 2px; min-height: 44px; padding: 2px; background: rgba(11, 10, 20, 0.6); border: 1px solid rgba(126, 224, 195, 0.3); border-radius: 10px; overflow: hidden; }
  .clip { flex-basis: 0; min-width: 2.2rem; display: flex; flex-direction: column; justify-content: center; padding: 0 0.4rem; border-radius: 7px; overflow: hidden; white-space: nowrap; }
  .clip.take { background: rgba(255, 200, 87, 0.22); }
  .clip.loop { background: rgba(126, 224, 195, 0.22); }
  .clip .name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
  .clip .len { font-size: 0.72rem; color: var(--fg-dim); }
  .head { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--accent-hit); }
  .add { display: flex; flex-wrap: wrap; gap: 0.35rem; }
  .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; }
  .list li { display: flex; align-items: center; gap: 0.25rem; }
  .list .n { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rep { min-width: 2rem; text-align: center; }
  button, select { min-width: 44px; min-height: 44px; font: inherit; color: var(--fg); background: var(--bg-elev); border: 1px solid rgba(126, 224, 195, 0.4); border-radius: 8px; padding: 0 0.6rem; }
  button:disabled, select:disabled { opacity: 0.4; }
  .export { justify-self: start; border-color: var(--accent-hit); }
</style>
