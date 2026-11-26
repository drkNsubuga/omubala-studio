<script lang="ts">
  import { onDestroy } from 'svelte';
  import { createRecorder, shareOrDownload, downloadBlob, type Recorder } from '../recorder';

  interface Props {
    ctx: AudioContext;
    masterGain: AudioNode;
  }
  let { ctx, masterGain }: Props = $props();

  let recorder: Recorder | null = null;
  let recording = $state(false);
  let blob = $state<Blob | null>(null);
  let url = $state<string | null>(null);
  let status = $state('');
  let audioEl = $state<HTMLAudioElement | null>(null);

  function setBlob(next: Blob | null) {
    if (url) URL.revokeObjectURL(url);
    blob = next;
    url = next ? URL.createObjectURL(next) : null;
  }

  function ensureRecorder(): Recorder {
    recorder ??= createRecorder(ctx, masterGain);
    return recorder;
  }

  async function toggle() {
    status = '';
    try {
      if (!recording) {
        ensureRecorder().start();
        recording = true;
        status = 'Recording started';
      } else {
        const result = await ensureRecorder().stop();
        recording = false;
        setBlob(result);
        status = 'Recording stopped';
      }
    } catch (e) {
      recording = false;
      status = e instanceof Error ? e.message : 'Recording failed';
    }
  }

  function play() {
    if (!audioEl) return;
    audioEl.currentTime = 0;
    void audioEl.play().catch(() => (status = 'Could not play recording'));
  }

  async function share() {
    if (!blob) return;
    try {
      const action = await shareOrDownload(blob);
      status = action === 'share' ? 'Shared' : 'Downloaded';
    } catch (e) {
      // User cancelling the share sheet raises AbortError; not an error to show.
      status = e instanceof DOMException && e.name === 'AbortError' ? '' : 'Share failed';
    }
  }

  function download() {
    if (!blob) return;
    const ext = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'm4a' : 'webm';
    downloadBlob(blob, `omuziki-recording.${ext}`);
    status = 'Downloaded';
  }

  onDestroy(() => {
    recorder?.dispose();
    if (url) URL.revokeObjectURL(url);
  });
</script>

<div class="record-bar" role="group" aria-label="Recording controls">
  <button type="button" class="rec" aria-pressed={recording} onclick={toggle}>
    {recording ? 'Stop recording' : 'Record'}
  </button>
  <button type="button" onclick={play} disabled={!url || recording} aria-label="Play recording">
    Play
  </button>
  <button type="button" onclick={share} disabled={!blob || recording} aria-label="Share recording">
    Share
  </button>
  <button
    type="button"
    onclick={download}
    disabled={!blob || recording}
    aria-label="Download recording"
  >
    Download
  </button>
  {#if url}
    <audio bind:this={audioEl} src={url} preload="auto"></audio>
  {/if}
  <span class="status" role="status" aria-live="polite" title={status}>{status}</span>
</div>

<style>
  .record-bar {
    display: flex;
    flex-wrap: nowrap;
    gap: 0.35rem;
    align-items: center;
    min-width: 0;
    padding-bottom: env(safe-area-inset-bottom, 0px);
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
  .rec[aria-pressed='true'] {
    background: #7a1f3d;
  }
  .status {
    flex: 0 1 auto;
    min-width: 0;
    font-size: 0.875rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .status:empty {
    display: none;
  }
</style>
