<script lang="ts">
  interface Props {
    /** AudioContext state; the prompt shows only while 'suspended'. */
    audioState: AudioContextState | 'suspended';
    resume: () => void | Promise<void>;
    label?: string;
  }
  let { audioState, resume, label = 'Tap to start' }: Props = $props();
</script>

{#if audioState === 'suspended'}
  <div class="tap-overlay">
    <button type="button" class="glow tap-btn" onclick={() => resume()}>{label}</button>
  </div>
{/if}

<style>
  .tap-overlay {
    position: fixed;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(11, 10, 20, 0.85);
    z-index: 100;
  }
  .tap-btn {
    min-width: 44px;
    min-height: 44px;
    padding: 1rem 2rem;
    font-size: 1.25rem;
    color: var(--fg);
    background: var(--bg-elev);
    border-radius: 0.75rem;
    cursor: pointer;
  }
</style>
