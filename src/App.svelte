<script lang="ts">
  import { onMount, type Component } from 'svelte';
  import { loadTargets, tunings } from './lib/instruments';
  import { qualityFor, readEnvironment, type QualityInput } from './lib/stage/quality';
  import { chooseViewMode, classifyTier, detectDeviceInfo, detectPhone, nextViewMode, type StageEvent, type ViewMode } from './lib/view-mode';
  import { watchCompact } from './lib/ui/viewport';
  import { presentationFor, watchReducedMotion } from './lib/motion';
  import { dictionary, t } from './lib/i18n';
  import { defaultSettingsFor, effectiveReducedMotion, loadSettings, saveSettings, type Settings } from './lib/settings';
  import type { Layout } from './lib/stage/arrange';
  import type { GrooveSample } from './lib/stage/scene';
  import InstrumentPicker from './lib/views/InstrumentPicker.svelte';
  import SettingsDrawer from './lib/views/SettingsDrawer.svelte';
  import { createEngine, type Engine } from './lib/audio/engine';
  import type { AudioCtxState } from './lib/audio/audio-state';
  import { PICKER_IDS, firstEnabled, pickerEntries, targetsForPicker, toggleActive, type PickerId } from './lib/picker';
  import { createSession, type Session, type SessionState } from './lib/session';
  import { createRecorder, downloadStamped, shareOrDownload } from './lib/recorder';
  import { spaceToggles } from './lib/transport';
  import { applyKeys, assignHandKeys, buildKeymap } from './lib/keymap';
  import { createKeyRouter } from './lib/key-router';
  import { drumParamErrors } from './lib/audio/drum-params';
  import GhostDancer from './lib/views/GhostDancer.svelte';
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
  // Phones start with the dancers off; a saved choice always wins.
  let settings = $state<Settings>(loadSettings(undefined, defaultSettingsFor(detectPhone())));
  let active = $state<PickerId[]>([firstEnabled(entries)]);
  let limitMsg = $state('');
  let limitTimer: ReturnType<typeof setTimeout> | undefined;
  const tr = (key: string) => t(dictionary, settings.locale, key);
  $effect(() => saveSettings($state.snapshot(settings) as Settings));
  $effect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = settings.locale;
  });

  // Keys are assigned per Active_Set (Requirements 11, 12): physical KeyboardEvent.code.
  const keyed = $derived(
    applyKeys(
      targets,
      assignHandKeys(
        active.map((id) => targetsForPicker(targets, id).map((t) => t.id)),
        active.length,
      ),
    ),
  );
  const groups = $derived(active.map((id) => ({ pickerId: id, targets: targetsForPicker(keyed, id) })));
  const activeTargets = $derived(groups.flatMap((g) => g.targets));
  const keymap = $derived(buildKeymap(keyed));
  const drumNote = drumParamErrors.map((x) => `${x.drumId}: ${x.reason}`).join('; ');

  // Reduced motion (Req 7.6, 7.7): live, no reload.
  let systemReduced = $state(false);
  const reducedMotion = $derived(effectiveReducedMotion(settings, systemReduced));
  const presentation = $derived(presentationFor(reducedMotion));
  onMount(() => watchReducedMotion((r) => (systemReduced = r)));

  // Phone layout below 700 px (Req 19.1, 19.8).
  let compact = $state(false);
  onMount(() => watchCompact((c) => (compact = c)));

  // Arrange mode (Req 22): Play mode on the 3D Stage only.
  let arranging = $state(false);
  const onLayoutChange = (l: Layout) => (settings.layout = l);

  // View mode (Req 1.5, 1.6).
  const info = detectDeviceInfo();
  const env = readEnvironment();
  let viewMode = $state<ViewMode>(chooseViewMode(classifyTier(info), info.hasWebGL2));
  // The Stage scales pixel ratio, shadows, dancer detail and cloth rate from the device tier, battery saver and Save-Data.
  const quality = $derived<QualityInput>({ tier: classifyTier(info), dpr: env.dpr, saver: settings.batterySaver || env.saveData, slow: false });
  let simpleNote = $state(false);
  const onStageFail = (ev: StageEvent) => {
    if (ev === 'too-slow' && viewMode === 'stage3d') simpleNote = true;
    viewMode = nextViewMode(viewMode, ev);
  };
  $effect(() => {
    if (mode !== 'play' || viewMode !== 'stage3d') arranging = false;
  });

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
      const qp = qualityFor({ ...quality, slow: false });
      const e = createEngine(targets, { maxVoices: qp.maxVoices, chorusSize: qp.chorusSize });
      e.onStateChange((s) => (audioState = s));
      engine = e;
    }
    if (!session) {
      const s = createSession({
        engine,
        createRecorder,
        shareOrDownload,
        downloadFile: downloadStamped,
        setLit: (id, on) => (replayLit[id] = on),
        getActive: () => [...active],
        setActive: (ids) => (active = ids),
        pickerOf: (id) => pickerById.get(id),
      });
      s.subscribe((st) => (sessionState = st));
      session = s;
    }
    await engine.resume();
    audioState = engine.state;
  }
  // Takes and loops (Req 23 to 25).
  let session = $state.raw<Session | null>(null);
  let sessionState = $state.raw<SessionState | null>(null);
  let replayLit = $state<Record<string, boolean>>({});
  const pickerById = new Map<string, PickerId>(
    PICKER_IDS.flatMap((p) => targetsForPicker(targets, p).map((x) => [x.id, p] as [string, PickerId])),
  );

  // Background_Singers: applied on engine creation and on every change.
  $effect(() => {
    engine?.setSingers(settings.singers);
  });

  // Groove feed for the Stage dancers; idle before the engine exists.
  const IDLE_SAMPLE: GrooveSample = {
    groove: { bpm: 0, energy: 0, isDrumGroove: false, idle: true },
    msSinceHit: 1e9,
  };
  const grooveSource = (): GrooveSample => {
    const e = engine;
    if (!e) return IDLE_SAMPLE;
    const now = performance.now();
    return { groove: e.getGroove(now), msSinceHit: e.msSinceLastHit(now) };
  };

  let dancerFailed = $state(false);
  const onDancerFail = () => (dancerFailed = true);
  const showGhost = $derived((viewMode === 'fallback' || dancerFailed) && settings.dancers.mode !== 'off');

  // Increments on every played Target so the Ghost_Dancer loop can wake up.
  let hits = $state(0);
  const onPlay = (id: string) => {
    hits++;
    void engine?.playTarget(id);
    session?.noteDown(id);
  };
  const onRelease = (id: string) => {
    engine?.releaseTarget(id);
    session?.noteUp(id);
  };

  function toggle(id: PickerId) {
    if (entries.find((e) => e.id === id)?.disabled) return;
    session?.userChangedActive();
    const r = toggleActive(active, id);
    active = r.set;
    limitMsg = r.messageKey ? tr(r.messageKey) : '';
    clearTimeout(limitTimer);
    if (limitMsg) limitTimer = setTimeout(() => (limitMsg = ''), 3500);
  }

  // One window key handler for every view (Requirement 11).
  let lit = $state<Record<string, boolean>>({});
  const litAll = $derived.by(() => {
    const out: Record<string, boolean> = { ...lit };
    for (const [id, on] of Object.entries(replayLit)) if (on) out[id] = true;
    return out;
  });
  let learnPress: ((id: string) => void) | null = null;
  // In Learn mode only the lesson's instrument has keys (none while choosing a lesson).
  let lessonPicker = $state<PickerId | null>(null);
  const lessonKeyed = $derived(
    lessonPicker
      ? applyKeys(targets, assignHandKeys([targetsForPicker(targets, lessonPicker).map((t) => t.id)], 1))
      : [],
  );
  const lessonKeymap = $derived(buildKeymap(lessonKeyed));
  const router = createKeyRouter({
    resolve: (code) =>
      mode === 'about' || arranging ? undefined : mode === 'learn' ? lessonKeymap.get(code) : keymap.get(code),
    down: (id) => {
      lit[id] = true;
      (mode === 'learn' && !arranging && learnPress ? learnPress : onPlay)(id);
    },
    up: (id) => {
      lit[id] = false;
      onRelease(id);
    },
  });
  function onSpace(e: KeyboardEvent) {
    const el = e.target instanceof HTMLElement ? e.target : null;
    const info = {
      code: e.code, repeat: e.repeat, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey, shift: e.shiftKey,
      targetTag: el?.tagName ?? '', targetRole: el?.getAttribute('role') ?? null, editable: !!el?.isContentEditable,
    };
    if (session && spaceToggles(info, { mode, arranging, recording: sessionState?.mode === 'recording' })) {
      e.preventDefault();
      session.toggle();
    }
  }
  $effect(() => {
    if (mode !== 'play') void session?.stop();
  });
  onMount(() => {
    window.addEventListener('keydown', onSpace);
    window.addEventListener('keydown', router.keyDown);
    window.addEventListener('keyup', router.keyUp);
    window.addEventListener('blur', router.releaseAll);
    return () => {
      window.removeEventListener('keydown', onSpace);
      session?.dispose();
      window.removeEventListener('keydown', router.keyDown);
      window.removeEventListener('keyup', router.keyUp);
      window.removeEventListener('blur', router.releaseAll);
      router.releaseAll();
    };
  });
  $effect(() => {
    void mode;
    router.releaseAll();
  });
  $effect(() => {
    if (arranging) router.releaseAll();
  });
</script>

<div class="app" class:compact class:play={mode === 'play'} data-presentation={presentation.mode}>
  <header class="top">
    <h1>{tr('app.title')}</h1>
    <nav class="modes" aria-label={tr('app.nav')}>
      <button type="button" class="glow" aria-pressed={mode === 'play'} title={tr('ui.play')} onclick={() => (mode = 'play')}><svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg><span class="ml">{tr('ui.play')}</span></button>
      <button type="button" class="glow" aria-pressed={mode === 'learn'} title={tr('ui.learn')} onclick={() => (mode = 'learn')}><svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5zM12 6v13.5" /></svg><span class="ml">{tr('ui.learn')}</span></button>
      <button type="button" class="glow" aria-pressed={mode === 'about'} title={tr('ui.about')} onclick={() => (mode = 'about')}><svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg><span class="ml">{tr('ui.about')}</span></button>
    </nav>
    <SettingsDrawer
      {settings}
      {tr}
      onChange={(next: Settings) => (settings = next)}
      {reducedMotion}
      arrange={{ available: mode === 'play' && viewMode === 'stage3d' && !!StageComp, on: arranging, toggle: () => (arranging = !arranging) }}
    />
  </header>

  {#if mode === 'play'}
    <InstrumentPicker {entries} {active} {tr} onToggle={toggle} {limitMsg} {drumNote} {reducedMotion} {compact} locale={settings.locale} />

    <p class="sr-note" role="status" aria-live="polite">{simpleNote ? tr('view.simple') : dancerFailed ? tr('dancer.fallback') : ''}</p>

    <main class="stage">
      {#if showGhost}
        <GhostDancer {engine} {hits} {reducedMotion} {tr} />
      {/if}
      <div class="views">
        {#if viewMode === 'stage3d' && StageComp}
          <StageComp
            {groups}
            {presentation}
            {onPlay}
            {onRelease}
            onFail={onStageFail}
            lit={litAll}
            dancers={settings.dancers}
            batterySaver={settings.batterySaver}
            notation={settings.notation}
            quality={quality}
            {reducedMotion}
            {grooveSource}
            {onDancerFail}
            bind:arranging
            layout={settings.layout}
            {onLayoutChange}
            {tr}
          />
        {:else}
          <FallbackView targets={activeTargets} {presentation} {onPlay} {onRelease} lit={litAll} {tr} />
        {/if}
      </div>
    </main>
  {:else if mode === 'learn'}
    <main>
      <Learn
        targets={lessonPicker ? lessonKeyed : targets}
        onLesson={(p) => (lessonPicker = p)}
        {errors}
        {presentation}
        {onPlay}
        {onRelease}
        bindPress={(fn) => (learnPress = fn)}
        StageComp={viewMode === 'stage3d' ? StageComp : null}
        onStageFail={onStageFail}
        {reducedMotion}
        {tr}
      />
    </main>
  {:else}
    <main>
      <About {tr} />
    </main>
  {/if}

  {#if engine && session && sessionState}
    <div class="record-dock">
      <RecordBar snap={sessionState} {session} {compact} {reducedMotion} {tr} />
    </div>
  {/if}

  <TapToStart audioState={engine ? audioState : 'suspended'} resume={start} {tr} />
</div>

<style>
  .app {
    min-height: 100vh;
    min-height: 100dvh;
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
  .modes button {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    box-sizing: border-box;
    height: 44px;
    min-width: 44px;
    max-width: 9rem;
    padding: 0 0.85rem;
    border-radius: 22px;
    line-height: 1;
    white-space: nowrap;
  }
  .mi {
    width: 1.1rem;
    height: 1.1rem;
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .ml {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* Narrow phones: mode buttons are icons only; the word stays as the tooltip and accessible name. */
  @media (max-width: 480px) {
    .ml {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
  }
  .modes {
    display: flex;
    align-items: center;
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
  .sr-note {
    margin: 0;
    font-size: 0.8rem;
    color: var(--fg-dim);
  }
  .sr-note:empty {
    display: none;
  }
  /* The Stage takes the remaining viewport height; the record bar stays reachable below. */
  .stage {
    position: relative;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 60vh;
  }
  .views {
    position: relative;
    z-index: 1;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
  }
  .record-dock {
    position: sticky;
    bottom: 0;
    z-index: 3;
    background: var(--bg);
  }
  .compact.play {
    height: 100dvh;
    overflow: hidden;
    gap: 0.35rem;
  }
  .compact .top {
    flex-wrap: nowrap;
    gap: 0.4rem;
  }
  .compact h1 {
    flex: 1 1 0;
    min-width: 0;
    font-size: 1rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .compact .modes {
    flex: 0 0 auto;
    gap: 0.25rem;
  }
  .compact .modes button {
    padding: 0 0.65rem;
  }
  @media (max-width: 359.98px) {
    .compact h1 {
      display: none;
    }
    .compact .top {
      justify-content: space-between;
    }
  }
  .compact.play .stage {
    flex: 1 1 0;
    min-height: 0;
  }
  .compact.play .views {
    min-height: 0;
  }
  .compact.play .views > :global(.stage3d) {
    flex: 1 1 0;
    min-height: 0;
  }
  .compact.play .record-dock {
    flex: 0 0 auto;
  }
  .views > :global(.stage3d) {
    flex: 1 1 auto;
    min-height: max(360px, 62dvh);
  }
</style>
