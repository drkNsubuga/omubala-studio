<script lang="ts">
  import { ICON_VIEWBOX } from '../icons';
  import type { PickerEntry, PickerId } from '../picker';
  import { buildCards, labelOr } from '../ui/cards';

  interface Props {
    entries: readonly PickerEntry[];
    active: readonly PickerId[];
    tr: (key: string) => string;
    onToggle: (id: PickerId) => void;
    /** Shown when the Active_Set limit is hit (picker.limit). */
    limitMsg?: string;
    /** Drum parameter validation note (kept from the old picker). */
    drumNote?: string;
    /** True when reduced motion is in effect: no hover or press transition. */
    reducedMotion?: boolean;
  }
  let { entries, active, tr, onToggle, limitMsg = '', drumNote = '', reducedMotion = false }: Props = $props();

  const cards = $derived(buildCards(entries));
  const tbc = $derived(labelOr(tr, 'ui.tbc', 'To be confirmed'));
</script>

<section class="picker-wrap" class:still={reducedMotion}>
  <ul class="picker" aria-label="Instruments">
    {#each cards as c (c.id)}
      <li>
        <button
          type="button"
          class="card"
          class:on={active.includes(c.id)}
          data-instrument={c.id}
          style="--hue: {c.hue}"
          aria-pressed={active.includes(c.id)}
          disabled={c.disabled}
          onclick={() => onToggle(c.id)}
        >
          <svg class="icon" viewBox={ICON_VIEWBOX} aria-hidden="true" focusable="false">
            <path d={c.icon} fill="currentColor" fill-rule="evenodd" />
          </svg>
          <span class="name">{tr(c.labelKey)} <abbr title={tbc}>TBC</abbr></span>
          <small>{tr(c.subtitleKey)}</small>
        </button>
        {#if c.disabled && c.reason}
          <p class="reason" role="note">{c.reason}</p>
        {/if}
        {#if c.id === 'drums' && drumNote}
          <p class="reason" role="note">{drumNote}</p>
        {/if}
      </li>
    {/each}
  </ul>
  {#if limitMsg}
    <p class="reason" role="status">{limitMsg}</p>
  {/if}
</section>

<style>
  .picker {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 0.6rem;
  }
  .card {
    --c: hsl(var(--hue) 85% 62%);
    width: 100%;
    min-width: 72px;
    min-height: 72px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.15rem;
    padding: 0.55rem 0.4rem;
    font: inherit;
    color: var(--fg);
    cursor: pointer;
    background: linear-gradient(160deg, hsl(var(--hue) 40% 16%), var(--bg-elev));
    border: 1px solid hsl(var(--hue) 50% 30%);
    border-radius: 14px;
    box-shadow: 0 0 0 0 transparent;
    transition:
      transform 120ms ease-out,
      box-shadow 160ms ease-out,
      border-color 160ms ease-out;
  }
  .card:hover:not(:disabled) {
    box-shadow: 0 0 14px 2px hsl(var(--hue) 85% 62% / 0.4);
    border-color: var(--c);
  }
  .card:active:not(:disabled) {
    transform: scale(0.94);
  }
  .card:focus-visible {
    outline: 2px solid var(--c);
    outline-offset: 2px;
  }
  .card.on,
  .card[aria-pressed='true'] {
    border-color: var(--c);
    box-shadow:
      0 0 18px 3px hsl(var(--hue) 85% 62% / 0.55),
      inset 0 0 14px hsl(var(--hue) 85% 62% / 0.25);
  }
  .card:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .icon {
    width: 2.1rem;
    height: 2.1rem;
    color: var(--c);
    filter: drop-shadow(0 0 5px hsl(var(--hue) 85% 62% / 0.7));
  }
  .name {
    font-weight: 600;
    font-size: 0.85rem;
    text-align: center;
  }
  abbr {
    font-size: 0.65rem;
    color: var(--fg-dim);
    text-decoration: none;
    border: 1px solid var(--fg-dim);
    border-radius: 4px;
    padding: 0 0.2rem;
  }
  small {
    color: var(--fg-dim);
  }
  .reason {
    margin: 0.25rem 0 0;
    max-width: 22rem;
    font-size: 0.8rem;
    color: var(--fg-dim);
  }
  /* Reduced motion: no hover or press transition (Requirement 17.8). */
  .still .card {
    transition: none;
  }
  .still .card:active:not(:disabled) {
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      transition: none;
    }
    .card:active:not(:disabled) {
      transform: none;
    }
  }
</style>
