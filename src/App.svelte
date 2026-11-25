<script lang="ts">
  import { onMount, type Component } from 'svelte';
  import { loadTargets, tunings } from './lib/instruments';
  import { chooseViewMode, classifyTier, detectDeviceInfo } from './lib/view-mode';
  import { presentationFor, watchReducedMotion } from './lib/motion';
  import { dictionary, t, type Locale } from './lib/i18n';
  import { createEngine, type Engine } from './lib/audio/engine';
  import type { AudioCtxState } from './lib/audio/audio-state';
  import { firstEnabled, pickerEntries, targetsForPicker, type PickerId } from './lib/picker';
  import FallbackView from './lib/views/FallbackView.svelte';
  import Learn from './lib/views/Learn.svelte';
  import About from './lib/views/About.svelte';
  import RecordBar from './lib/views/RecordBar.svelte';
  import TapToStart from './lib/views/TapToStart.svelte';

  type Mode = 'play' | 'learn' | 'about';

  // One shared Target list feeds the Stage, the Fallback_View and Learn (Req 1.5).
  const { targets, errors } = loadTargets(tunings);
  const entries = pickerEntries(targets, errors);

  let mode = $state<Mode>('play');
  let locale = $state<Locale>('en');
  let selected = $state<PickerId>(firstEnabled(entries));
  const tr = (key: string) => t(dictionary, locale, key);

  const selectedTargets = $derived(targetsForPicker(targets, selected));

  // Reduced motion (Req 7.6, 7.7): live, no reload.
  let reducedMotion = $state(false);
  const presentation = $derived(presentationFor(reducedMotion));
  onMount(() => watchReducedMotion((r) => (reducedMotion = r)));

  // View mode (Req 1.5, 1.6).
  const info = detectDeviceInfo();
  const viewMode = chooseViewMode(classifyTier(info), info.hasWebGL2);

  // Stage3D lazy chunk, loaded after the 2D shell paints (Req 1.1).
  let StageComp = $state<Component<any> | null>(null);
  onMount(() => {
    if (viewMode !== 'stage3d') return;
    let cancelled = false;
    requestAnimationFrame(() =>
      setTimeout(() => {
        import('./lib/views/Stage3D.svelte')
          .then((m) => {
            if (!cancelled) StageComp = m.default as Component<any>;
          })
          .catch(() => {
            /* stay on the Fallback_View */
          });
      }, 0),
    );
    return () => {
      cancelled = true;
    };
  });

  // Engine created lazily on the first gesture (Req 3.5).
  let engine = $state<Engine | null>(null);
  let audioState = $state<AudioCtxState>('suspended');

  async function start() {
    if (!engine) {
      const e = createEngine(targets);
      e.onStateChange((s) => (audioState = s));
      engine = e;
    }
    await engine.resume();
    audioState = engine.state;
  }

  const onPlay = (id: string) => {
    void engine?.playTarget(id);
  };
  const onRelease = (id: string) => engine?.releaseTarget(id);

  function select(id: PickerId) {
    if (!entries.find((e) => e.id === id)?.disabled) selected = id;
  }
</script>

<div class="app" data-presentation={presentation.mode}>
  <header class="top">
    <h1>{tr('app.title')}</h1>
    <nav class="modes" aria-label="Mode">
      <button type="button" class="glow" aria-pressed={mode === 'play'} onclick={() => (mode = 'play')}>{tr('ui.play')}</button>
      <button type="button" class="glow" aria-pressed={mode === 'learn'} onclick={() => (mode = 'learn')}>{tr('ui.learn')}</button>
      <button type="button" class="glow" aria-pressed={mode === 'about'} onclick={() => (mode = 'about')}>{tr('ui.about')}</button>
    </nav>
    <div class="locale" role="group" aria-label={tr('ui.language')}>
      <button type="button" class="glow" aria-pressed={locale === 'en'} onclick={() => (locale = 'en')}>EN</button>
      <button type="button" class="glow" aria-pressed={locale === 'lg'} onclick={() => (locale = 'lg')}>LG</button>
    </div>
  </header>

  {#if mode === 'play'}
    <ul class="picker" aria-label="Instruments">
      {#each entries as e (e.id)}
        <li>
          <button
            type="button"
            class="glow pick"
            data-instrument={e.id}
            aria-pressed={selected === e.id}
            disabled={e.disabled}
            onclick={() => select(e.id)}
          >
            <span>{tr(e.labelKey)}</span>
            <small>{tr(e.subtitleKey)}</small>
          </button>
          {#if e.disabled && e.reason}
            <p class="reason" role="note">{e.reason}</p>
          {/if}
        </li>
      {/each}
    </ul>

    <main class="stage">
      {#if viewMode === 'stage3d' && StageComp}
        <StageComp targets={selectedTargets} {presentation} {onPlay} {onRelease} />
      {:else}
        <FallbackView targets={selectedTargets} {presentation} {onPlay} {onRelease} />
      {/if}
    </main>
  {:else if mode === 'learn'}
    <main>
      <Learn {targets} {errors} {presentation} {onPlay} {onRelease} />
    </main>
  {:else}
    <main>
      <About />
    </main>
  {/if}

  {#if engine}
    <RecordBar ctx={engine.ctx} masterGain={engine.masterGain} />
  {/if}

  <TapToStart audioState={engine ? audioState : 'suspended'} resume={start} />
</div>

<style>
  .app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.5rem;
  }
  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }
  h1 {
    font-size: 1.25rem;
    margin: 0;
    flex: 1 1 auto;
  }
  .modes,
  .locale {
    display: flex;
    gap: 0.4rem;
  }
  button {
    min-width: 44px;
    min-height: 44px;
    background: var(--bg-elev);
    color: var(--fg);
    border-radius: 8px;
    font: inherit;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    border-color: var(--accent-hit);
  }
  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .picker {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .pick {
    display: flex;
    flex-direction: column;
    padding: 0.4rem 0.8rem;
  }
  .pick small {
    color: var(--fg-dim);
  }
  .reason {
    margin: 0.25rem 0 0;
    max-width: 22rem;
    font-size: 0.8rem;
    color: var(--fg-dim);
  }
  .stage {
    flex: 1 1 auto;
  }
</style>
