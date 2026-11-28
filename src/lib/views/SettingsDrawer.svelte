<script lang="ts">
  import { tick } from 'svelte';
  import { NOTATION_MODES, type NotationMode } from '../stage/notation';
  import type { Settings } from '../settings';
  import { labelOr } from '../ui/cards';
  import { dictionary, t } from '../i18n';
  import {
    DANCER_MODE_OPTIONS,
    DANCER_WHO_OPTIONS,
    DRAWER_CLOSED,
    LOCALE_OPTIONS,
    MOTION_OPTIONS,
    edit,
    reduceDrawer,
    type DrawerEvent,
    type DrawerState,
    type Option,
  } from '../ui/drawer';

  interface Props {
    settings: Settings;
    tr?: (key: string) => string;
    /** Called with the full next Settings value after each control change. */
    onChange: (next: Settings) => void;
    reducedMotion?: boolean;
    /** Arrange mode entry; hidden when the Stage is not available. */
    arrange?: { available: boolean; on: boolean; toggle: () => void };
  }
  let { settings, tr = (k: string) => t(dictionary, 'en', k), onChange, reducedMotion = false, arrange }: Props = $props();

  let state = $state<DrawerState>({ ...DRAWER_CLOSED });
  let button: HTMLButtonElement;
  let panel: HTMLDivElement | undefined = $state();
  let root: HTMLDivElement;

  const L = (key: string, fallback: string) => labelOr(tr, key, fallback);
  const optLabel = (o: Option<string>) => (o.key ? L(o.key, o.fallback) : L(`settings.locale.${o.value}`, o.fallback));

  async function send(ev: DrawerEvent) {
    const next = reduceDrawer(state, ev);
    if (next === state) return;
    state = next;
    await tick();
    if (next.focus === 'panel') panel?.focus();
    else button?.focus();
  }

  function onWindowPointer(e: PointerEvent) {
    if (!state.open) return;
    if (root.contains(e.target as Node)) return; // button and panel handle themselves
    void send('outside');
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && state.open) {
      e.stopPropagation();
      void send('escape');
    }
  }
  // Window listeners: outside tap and Escape close the drawer.
  $effect(() => {
    window.addEventListener('pointerdown', onWindowPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onWindowPointer);
      window.removeEventListener('keydown', onKey);
    };
  });
  let notationOpen = $state(false);
  /** "Letters: C D E" -> example "C D E" in a pill and name "Letters". Labels without a colon show whole. */
  function notationParts(v: NotationMode): { eg: string; name: string } {
    const full = L('settings.notation.' + v, v);
    const k = full.indexOf(': ');
    return k < 0 ? { eg: full, name: '' } : { eg: full.slice(k + 2), name: full.slice(0, k) };
  }</script>

<div class="drawer" class:still={reducedMotion} bind:this={root}>
  <button
    type="button"
    class="gear"
    bind:this={button}
    aria-haspopup="dialog"
    aria-expanded={state.open}
    aria-controls="settings-panel"
    aria-label={L('settings.open', 'Settings')}
    onclick={() => send('button')}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        fill-rule="evenodd"
        d="M10.3 2h3.4l.5 2.6 1.6.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.6 2.6.5v3.4l-2.6.5-.7 1.6 1.5 2.2-2.4 2.4-2.2-1.5-1.6.7-.5 2.6h-3.4l-.5-2.6-1.6-.7-2.2 1.5-2.4-2.4 1.5-2.2-.7-1.6L2 13.7v-3.4l2.6-.5.7-1.6-1.5-2.2 2.4-2.4 2.2 1.5 1.6-.7zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"
      />
    </svg>
  </button>

  {#if state.open}
    <div
      id="settings-panel"
      class="panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="settings-title"
      tabindex="-1"
      bind:this={panel}
    >
      <h2 id="settings-title">{L('settings.title', 'Settings')}</h2>

      <fieldset>
        <legend>{L('settings.dancers', 'Dancers')}</legend>
        <div class="seg">
          {#each DANCER_MODE_OPTIONS as o (o.value)}
            <button
              type="button"
              aria-pressed={settings.dancers.mode === o.value}
              onclick={() => onChange(edit.dancerMode(settings, o.value))}>{optLabel(o)}</button
            >
          {/each}
        </div>
      </fieldset>

      <fieldset>
        <legend>{L('settings.who', 'Who dances')}</legend>
        <div class="seg">
          {#each DANCER_WHO_OPTIONS as o (o.value)}
            <button
              type="button"
              aria-pressed={settings.dancers.who === o.value}
              onclick={() => onChange(edit.dancerWho(settings, o.value))}>{optLabel(o)}</button
            >
          {/each}
        </div>
      </fieldset>

      {#if arrange?.available}
        <fieldset>
          <legend>{L('arrange.legend', 'Layout')}</legend>
          <div class="seg">
            <button
              type="button"
              aria-pressed={arrange.on}
              onclick={() => {
                arrange.toggle();
                void send('escape');
              }}>{arrange.on ? L('arrange.done', 'Done') : L('arrange.toggle', 'Arrange')}</button
            >
          </div>
          <p class="hint">{L('arrange.hint', 'Move and turn instruments and dancers.')}</p>
        </fieldset>
      {/if}
      <label class="row">
        <input
          type="checkbox"
          checked={settings.singers}
          onchange={(e) => onChange(edit.singers(settings, e.currentTarget.checked))}
        />
        <span>{L('settings.singers', 'Background singers')}</span>
      </label>

      <fieldset>
        <legend>{L('settings.motion', 'Motion')}</legend>
        <div class="seg">
          {#each MOTION_OPTIONS as o (o.value)}
            <button
              type="button"
              aria-pressed={settings.motion === o.value}
              onclick={() => onChange(edit.motion(settings, o.value))}>{optLabel(o)}</button
            >
          {/each}
        </div>
      </fieldset>

      <fieldset>
        <legend>{L('settings.language', 'Language')}</legend>
        <div class="seg">
          {#each LOCALE_OPTIONS as o (o.value)}
            <button
              type="button"
              aria-pressed={settings.locale === o.value}
              onclick={() => onChange(edit.locale(settings, o.value))}>{optLabel(o)}</button
            >
          {/each}
        </div>
      </fieldset>

      <fieldset>
        <legend>{L('settings.notation', 'Note names on instruments')}</legend>
        <div class="dd">
          <button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded={notationOpen} onclick={() => (notationOpen = !notationOpen)}>
            <span class="dd-eg">{notationParts(settings.notation).eg}</span>
            <span class="dd-name">{notationParts(settings.notation).name}</span>
            <span class="dd-chev" aria-hidden="true">{notationOpen ? '▴' : '▾'}</span>
          </button>
          {#if notationOpen}
            <div class="dd-list" role="listbox" aria-label={L('settings.notation', 'Note names on instruments')}>
              {#each NOTATION_MODES as v (v)}
                <button
                  type="button"
                  role="option"
                  class="dd-opt"
                  aria-selected={settings.notation === v}
                  onclick={() => {
                    onChange(edit.notation(settings, v));
                    notationOpen = false;
                  }}
                >
                  <span class="dd-eg">{notationParts(v).eg}</span>
                  <span class="dd-name">{notationParts(v).name}</span>
                </button>
              {/each}
            </div>
          {/if}
        </div>
        <p class="hint">{L('settings.notation.hint', 'Teaching aids, not traditional tunings (TBC).')}</p>
      </fieldset>
      <label class="row">
        <input
          type="checkbox"
          checked={settings.batterySaver}
          onchange={(e) => onChange(edit.batterySaver(settings, e.currentTarget.checked))}
        />
        <span>{L('settings.saver', 'Battery saver')}</span>
      </label>
    </div>
  {/if}
</div>

<style>
  .dd { position: relative; }
  .dd-btn, .dd-opt { display: flex; align-items: center; gap: 0.6rem; width: 100%; min-height: 44px; padding: 0.4rem 0.7rem; border-radius: 10px; border: 1px solid var(--line, #6c6a9a); background: #0a0a16; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .dd-btn[aria-expanded='true'] { border-color: #ffc14d; }
  .dd-eg { flex: none; min-width: 4.2rem; padding: 0.15rem 0.5rem; border-radius: 999px; background: rgba(255, 193, 77, 0.14); color: #ffd98a; text-align: center; font-weight: 600; white-space: nowrap; }
  .dd-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .dd-chev { flex: none; opacity: 0.7; }
  .dd-list { display: grid; gap: 0.3rem; margin-top: 0.3rem; padding: 0.3rem; border-radius: 12px; border: 1px solid #6c6a9a; background: #12122a; }
  .dd-opt { border-color: transparent; }
  .dd-opt[aria-selected='true'] { background: #3a302e; border-color: #ffc14d; }
  .dd-opt:focus-visible, .dd-btn:focus-visible { outline: 2px solid #ffc14d; outline-offset: 2px; }
  .drawer {
    position: relative;
  }
  .gear {
    width: 44px;
    height: 44px;
    padding: 0;
    display: grid;
    place-items: center;
    color: var(--accent);
    background: var(--bg-elev);
    border: 1px solid var(--accent);
    border-radius: 50%;
    box-shadow: var(--glow);
    cursor: pointer;
  }
  .gear svg {
    width: 24px;
    height: 24px;
  }
  .gear[aria-expanded='true'] {
    border-color: var(--accent-hit);
    color: var(--accent-hit);
  }
  .panel {
    position: absolute;
    top: calc(100% + 0.5rem);
    right: 0;
    z-index: 20;
    width: min(20rem, calc(100vw - 1rem));
    max-height: min(80vh, calc(100dvh - 4.5rem));
    overflow: auto;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
    padding: 0.9rem;
    background: var(--bg-elev);
    color: var(--fg);
    border: 1px solid var(--accent);
    border-radius: 16px;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.6), var(--glow);
    animation: slide-in 180ms ease-out;
  }
  .panel:focus {
    outline: none;
  }
  h2 {
    margin: 0;
    font-size: 1.05rem;
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: 0.3rem;
    font-size: 0.8rem;
    color: var(--fg-dim);
  }
  .hint {
    margin: 0.3rem 0 0;
    font-size: 0.75rem;
    color: var(--fg-dim);
  }
  .pick {
    width: 100%;
    min-height: 44px;
    padding: 0 0.6rem;
    font: inherit;
    color: var(--fg);
    background: var(--bg);
    border: 1px solid var(--fg-dim);
    border-radius: 10px;
  }
  .seg {
    display: flex;
    gap: 0.35rem;
  }
  .seg button {
    min-width: 0;
    padding: 0 0.3rem;
    overflow-wrap: anywhere;
    flex: 1 1 0;
    min-width: 44px;
    min-height: 44px;
    font: inherit;
    color: var(--fg);
    background: var(--bg);
    border: 1px solid var(--fg-dim);
    border-radius: 10px;
    cursor: pointer;
  }
  .seg button[aria-pressed='true'] {
    border-color: var(--accent-hit);
    background: rgba(255, 200, 87, 0.15);
    box-shadow: 0 0 10px rgba(255, 200, 87, 0.35);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 44px;
    cursor: pointer;
  }
  .row input {
    width: 24px;
    height: 24px;
    accent-color: var(--accent);
  }
  button:focus-visible,
  .row input:focus-visible {
    outline: 2px solid var(--accent-hit);
    outline-offset: 2px;
  }
  @keyframes slide-in {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  /* Reduced motion: no slide (Requirement 17.8). */
  .still .panel {
    animation: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .panel {
      animation: none;
    }
  }
</style>
