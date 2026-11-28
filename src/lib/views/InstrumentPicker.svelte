<script lang="ts">
  import { ICON_VIEWBOX } from '../icons';
  import type { PickerEntry, PickerId } from '../picker';
  import { buildCards, labelOr, nameDisplay, noteText, MIN_CHIP_PX } from '../ui/cards';
  import type { Locale } from '../i18n';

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
    /** True below 700 px: render the horizontal chip strip instead of the card grid (Requirement 19.3). */
    compact?: boolean;
    /** Active language: not en shows the local name with the English name below. */
    locale?: Locale;
  }
  let {
    entries,
    active,
    tr,
    onToggle,
    limitMsg = '',
    drumNote = '',
    reducedMotion = false,
    compact = false,
    locale = 'en',
  }: Props = $props();

  const cards = $derived(buildCards(entries));
  const tbc = $derived(labelOr(tr, 'ui.tbc', 'To be confirmed'));
  // The limit warning is a toast; the note line keeps only the other messages.
  const note = $derived(noteText(cards, '', drumNote));
  const stripLabel = $derived(labelOr(tr, 'picker.strip', 'Choose instruments'));
</script>

{#if compact}
  <section class="chip-wrap" class:still={reducedMotion} style="--chip-min: {MIN_CHIP_PX}px">
    <ul class="chips" aria-label={stripLabel}>
      {#each cards as c (c.id)}
        <li>
          <button
            type="button"
            class="chip"
            class:on={active.includes(c.id)}
            data-instrument={c.id}
            style="--hue: {c.hue}"
            aria-pressed={active.includes(c.id)}
            aria-label={tr(c.labelKey) + ' ' + tbc}
            title={tr(c.labelKey)}
            disabled={c.disabled}
            onclick={() => onToggle(c.id)}
          >
            <svg class="icon" viewBox={ICON_VIEWBOX} aria-hidden="true" focusable="false">
              <path d={c.icon} fill="currentColor" fill-rule="evenodd" />
            </svg>
            <span class="name">{nameDisplay(tr, c.labelKey, locale).primary}</span>
            <abbr title={tbc}>{tr('picker.tbcAbbr')}</abbr>
          </button>
        </li>
      {/each}
    </ul>
    <p class="note" role="status">{note}</p>
    {#if limitMsg}
      <div class="toast" role="alert">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="M12 2 1 21h22zM11 9h2v6h-2zm0 8h2v2h-2z" /></svg>
        <span>{limitMsg}</span>
      </div>
    {/if}
  </section>
{:else}
<section class="picker-wrap" class:still={reducedMotion}>
  <ul class="picker" aria-label={tr('picker.list')}>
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
          <span class="name">{nameDisplay(tr, c.labelKey, locale).primary} <abbr title={tbc}>{tr('picker.tbcAbbr')}</abbr></span>
          <small>{nameDisplay(tr, c.labelKey, locale).secondary ?? tr(c.subtitleKey)}</small>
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
    <div class="toast" role="alert">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="M12 2 1 21h22zM11 9h2v6h-2zm0 8h2v2h-2z" /></svg>
      <span>{limitMsg}</span>
    </div>
  {/if}
</section>
{/if}

<style>
  .chip-wrap,
  .picker-wrap {
    position: relative;
  }
  /* Warning toast: floats under the picker so nothing below it moves. */
  .toast {
    position: absolute;
    left: 0.5rem;
    top: calc(100% - 0.1rem);
    z-index: 6;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    max-width: calc(100% - 1rem);
    padding: 0.4rem 0.8rem 0.4rem 0.6rem;
    font-size: 0.82rem;
    line-height: 1.25;
    border-radius: 18px;
    font-weight: 600;
    color: var(--fg);
    background: linear-gradient(160deg, rgba(255, 200, 87, 0.22), var(--bg-elev));
    border: 1px solid var(--accent-hit);
    box-shadow: 0 0 14px 2px rgba(255, 200, 87, 0.35);
    animation: toast-in 180ms ease-out;
  }
  .toast svg {
    width: 1.2rem;
    height: 1.2rem;
    flex: none;
    color: var(--accent-hit);
  }
  @keyframes toast-in {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  .still .toast {
    animation: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .toast {
      animation: none;
    }
  }
  /* Instruments that are not in the Active_Set are shown in grayscale; active ones keep their colour. */
  .chip:not(.on):not(:disabled),
  .card:not(.on):not(:disabled) {
    filter: grayscale(1);
    opacity: 0.72;
  }
  .chip:not(.on):not(:disabled):hover,
  .card:not(.on):not(:disabled):hover,
  .chip:not(.on):not(:disabled):focus-visible,
  .card:not(.on):not(:disabled):focus-visible {
    filter: grayscale(0.35);
    opacity: 1;
  }
  .chips {
    list-style: none;
    margin: 0;
    padding: 0.25rem 0.25rem 0.35rem;
    display: flex;
    flex-wrap: nowrap;
    gap: 0.45rem;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x proximity;
    -webkit-overflow-scrolling: touch;
  }
  .chips li {
    flex: 0 0 auto;
    scroll-snap-align: start;
  }
  .chip {
    --c: hsl(var(--hue) 85% 62%);
    min-width: var(--chip-min, 44px);
    min-height: var(--chip-min, 44px);
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0 0.7rem 0 0.5rem;
    font: inherit;
    color: var(--fg);
    cursor: pointer;
    white-space: nowrap;
    background: linear-gradient(160deg, hsl(var(--hue) 40% 16%), var(--bg-elev));
    border: 1px solid hsl(var(--hue) 50% 30%);
    border-radius: 999px;
    box-shadow: 0 0 8px 0 hsl(var(--hue) 85% 62% / 0.25);
    transition:
      transform 100ms ease-out,
      box-shadow 140ms ease-out,
      border-color 140ms ease-out;
  }
  .chip:active:not(:disabled) {
    transform: scale(0.95);
    border-color: var(--c);
  }
  .chip:focus-visible {
    outline: 2px solid var(--c);
    outline-offset: 2px;
  }
  .chip.on,
  .chip[aria-pressed='true'] {
    border-color: var(--c);
    background: linear-gradient(160deg, hsl(var(--hue) 55% 24%), var(--bg-elev));
    box-shadow:
      0 0 12px 2px hsl(var(--hue) 85% 62% / 0.55),
      inset 0 0 10px hsl(var(--hue) 85% 62% / 0.25);
  }
  .chip:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .chip .icon {
    width: 1.5rem;
    height: 1.5rem;
    flex: none;
    color: var(--c);
    filter: drop-shadow(0 0 4px hsl(var(--hue) 85% 62% / 0.7));
  }
  .chip .name {
    font-weight: 600;
    font-size: 0.85rem;
  }
  /* Narrow screens: a chip is just its icon until it is active; then it also shows its name. */
  .chip:not(.on) .name,
  .chip:not(.on) abbr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .chip:not(.on) {
    padding: 0 0.55rem;
  }
  .chip.on .name {
    max-width: 7.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chip .icon {
    position: relative;
  }
  .note {
    margin: 0.1rem 0.5rem 0;
    font-size: 0.8rem;
    color: var(--fg-dim);
  }
  .note:empty {
    display: none;
  }
  .still .chip,
  .still .chip:active:not(:disabled) {
    transition: none;
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .chip,
    .chip:active:not(:disabled) {
      transition: none;
      transform: none;
    }
    .chips {
      scroll-behavior: auto;
    }
  }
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
