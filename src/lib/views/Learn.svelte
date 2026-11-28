<script lang="ts">
  import type { Component } from 'svelte';
  import type { Target, TuningError } from '../instruments';
  import type { PickerId } from '../picker';
  import { dictionary, t } from '../i18n';
  import FallbackView from './FallbackView.svelte';
  import type { PresentationConfig } from '../motion';
  import {
    parseLesson,
    createScheduler,
    classifyHit,
    GOOD_MS,
    type Lesson,
    type HitGrade,
    type Scheduler,
    type ScoreSummary,
  } from '../lessons/lesson-engine';

  interface Props {
    targets: Target[];
    errors: TuningError[];
    presentation: PresentationConfig;
    onPlay: (id: string) => void;
    onRelease: (id: string) => void;
    /** Lets App route physical keys through the lesson grader. */
    bindPress?: (fn: ((id: string) => void) | null) => void;
    /** The lazy 3D Stage component, when loaded. Learn shows the real instrument on it. */
    StageComp?: Component<any> | null;
    onStageFail?: (e: any) => void;
    reducedMotion?: boolean;
    tr?: (key: string) => string;
    /** Picker id of the lesson being played, or null. App limits keyboard keys to it. */
    onLesson?: (pickerId: PickerId | null) => void;
  }
  let { targets, errors, presentation, onPlay, onRelease, bindPress, StageComp = null, onStageFail = () => {}, reducedMotion = false, tr = (k: string) => t(dictionary, 'en', k), onLesson = () => {} }: Props = $props();

  // Metronome beat and lead-in before the first event (lesson clock t = 0).
  const DEFAULT_BEAT_MS = 500;
  const LEAD_IN_MS = 3000;
  // Practice speed: 1 is the lesson's own tempo. Slow is the default so a learner can follow.
  const SPEEDS = [
    { value: 0.4, key: 'learn.speed.verySlow' },
    { value: 0.6, key: 'learn.speed.slow' },
    { value: 1, key: 'learn.speed.normal' },
  ];
  let speed = $state(0.4);
  const PULSE_MS = 120;

  // ---- Lesson loading (Req 4.1, 4.6) ----
  const modules = import.meta.glob('../../../data/lessons/*.json', {
    eager: true,
    import: 'default',
  }) as Record<string, unknown>;

  const loaded: { lessons: Lesson[]; loadErrors: { file: string; reason: string }[] } = (() => {
    const lessons: Lesson[] = [];
    const loadErrors: { file: string; reason: string }[] = [];
    for (const path of Object.keys(modules).sort()) {
      const file = path.split('/').pop() ?? path;
      const r = parseLesson(file, modules[path]);
      if (r.ok) lessons.push(r.lesson);
      else loadErrors.push({ file: r.file, reason: r.reason });
    }
    return { lessons, loadErrors };
  })();

  /** "drum" maps to drum-* targets; others match their own instrumentId. */
  function targetsFor(lesson: Lesson): Target[] {
    const id = lesson.instrumentId;
    return targets.filter((t) => t.instrumentId === id || t.instrumentId.startsWith(`${id}-`));
  }

  /** Why a lesson cannot be played: raw data text, or a dictionary key with its {id}. */
  type Reason = { raw: string } | { key: string; id: string };

  /** Returns a reason when the lesson cannot be played, else null. (Req 2.7, 2.14) */
  function unavailableReason(lesson: Lesson): Reason | null {
    const own = targetsFor(lesson);
    if (own.length === 0) {
      const err = errors.find((e) => e.instrumentId === lesson.instrumentId);
      return err?.reason ? { raw: err.reason } : { key: 'learn.noTargets', id: lesson.instrumentId };
    }
    const known = new Set(targets.map((t) => t.id));
    const missing = lesson.events.find((e) => !known.has(e.targetId));
    return missing ? { key: 'learn.unknownTarget', id: missing.targetId } : null;
  }

  const entries = $derived(
    loaded.lessons.map((lesson) => ({ lesson, reason: unavailableReason(lesson) })),
  );

  // ---- Choosing a lesson ----
  const instLabel = (id: string): string => {
    const v = tr(`learn.inst.${id}`);
    return v && v !== `learn.inst.${id}` ? v : id;
  };
  const reasonText = (r: Reason): string =>
    'raw' in r ? r.raw : tr(r.key).replace('{id}', r.id);
  const STARTER_MAX_NOTES = 6;
  let filter = $state<string>('all');
  const instrumentsWithLessons = $derived([...new Set(entries.map((e) => e.lesson.instrumentId))]);
  const shown = $derived(
    entries
      .filter((e) => filter === 'all' || e.lesson.instrumentId === filter)
      .sort(
        (a, b) =>
          a.lesson.instrumentId.localeCompare(b.lesson.instrumentId) ||
          a.lesson.events.length - b.lesson.events.length,
      ),
  );
  const levelOf = (l: Lesson): 'starter' | 'practice' => (l.events.length <= STARTER_MAX_NOTES ? 'starter' : 'practice');
  const durationSec = (l: Lesson): number => Math.round((l.events[l.events.length - 1].atMs / speed + LEAD_IN_MS) / 1000);

  // ---- Session state ----
  let activeId = $state<string | null>(null);
  let phase = $state<'idle' | 'running' | 'finished'>('idle');
  let playSpeed = $state(1); // speed of the running lesson
  let nowT = $state(0); // lesson clock in ms (negative during lead-in)
  let gradeCount = $state(0);
  let lastFeedback = $state('');
  let hitFlash = $state<Record<string, boolean>>({});
  let summary = $state<ScoreSummary | null>(null);

  let scheduler: Scheduler | null = null;
  let sortedEvents: Lesson['events'] = [];
  let usedEvents = new Set<number>();
  let startedAt = 0;
  let raf = 0;

  const active = $derived(entries.find((e) => e.lesson.id === activeId)?.lesson ?? null);
  const activeTargets = $derived(active ? targetsFor(active) : []);

  const upcoming = $derived.by(() => {
    if (phase !== 'running') return null;
    for (let i = 0; i < sortedEvents.length; i++) {
      if (!usedEvents.has(i) && sortedEvents[i].atMs - nowT >= -GOOD_MS) return sortedEvents[i];
    }
    return null;
  });
  const BEAT_MS = $derived(active?.bpm ? 60000 / (active.bpm * playSpeed) : DEFAULT_BEAT_MS / playSpeed);
  const beatPulse = $derived(
    phase === 'running' && ((nowT % BEAT_MS) + BEAT_MS) % BEAT_MS < PULSE_MS,
  );
  const pickerId = $derived<PickerId>(active?.instrumentId === 'drum' ? 'drums' : ((active?.instrumentId ?? 'drums') as PickerId));
  const groups = $derived([{ pickerId, targets: activeTargets }]);
  // The next note glows on the real instrument; a played note flashes.
  const stageLit = $derived.by(() => {
    const out: Record<string, boolean> = { ...hitFlash };
    if (phase === 'running' && upcoming) out[upcoming.targetId] = true;
    return out;
  });
  const progress = $derived(active ? gradeCount / active.events.length : 0);

  function stopLoop(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function loop(): void {
    if (!scheduler) return;
    nowT = performance.now() - startedAt - LEAD_IN_MS;
    scheduler.tick(nowT);
    gradeCount = scheduler.grades().length;
    if (scheduler.done) {
      summary = scheduler.summary();
      phase = 'finished';
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function start(lesson: Lesson): void {
    stopLoop();
    activeId = lesson.id;
    onLesson(lesson.instrumentId === 'drum' ? 'drums' : (lesson.instrumentId as PickerId));
    playSpeed = speed;
    const slowed = { ...lesson, events: lesson.events.map((e) => ({ ...e, atMs: Math.round(e.atMs / playSpeed) })) };
    scheduler = createScheduler(slowed);
    sortedEvents = [...slowed.events].sort((a, b) => a.atMs - b.atMs);
    usedEvents = new Set();
    summary = null;
    gradeCount = 0;
    lastFeedback = '';
    startedAt = performance.now();
    nowT = -LEAD_IN_MS;
    phase = 'running';
    raf = requestAnimationFrame(loop);
  }

  function retry(): void {
    if (active) start(active);
  }

  function back(): void {
    stopLoop();
    scheduler = null;
    activeId = null;
    phase = 'idle';
    summary = null;
    onLesson(null);
  }

  $effect(() => () => {
    stopLoop();
    onLesson(null);
  });

  function press(id: string): void {
    onPlay(id);
    if (phase !== 'running' || !scheduler) return;
    const t = performance.now() - startedAt - LEAD_IN_MS;
    // Nearest unused event for the pressed target.
    let idx = -1;
    let best = Infinity;
    for (let i = 0; i < sortedEvents.length; i++) {
      if (usedEvents.has(i) || sortedEvents[i].targetId !== id) continue;
      const d = Math.abs(t - sortedEvents[i].atMs);
      if (d < best) {
        best = d;
        idx = i;
      }
    }
    if (idx < 0 || classifyHit(best) === 'miss') {
      lastFeedback = 'miss';
      return;
    }
    const grade: HitGrade | null = scheduler.hit(t);
    if (grade && grade !== 'miss') usedEvents.add(idx);
    lastFeedback = grade ?? 'miss';
    gradeCount = scheduler.grades().length;
    hitFlash[id] = true;
    setTimeout(() => (hitFlash[id] = false), 150);
    if (scheduler.done) {
      stopLoop();
      summary = scheduler.summary();
      phase = 'finished';
    }
  }

  $effect(() => {
    bindPress?.(press);
    return () => bindPress?.(null);
  });

  function release(id: string): void {
    onRelease(id);
  }

  function keyDown(e: KeyboardEvent, id: string): void {
    if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    press(id);
  }
  function keyUp(e: KeyboardEvent, id: string): void {
    if (e.key === 'Enter' || e.key === ' ') release(id);
  }

  function labelOf(id: string): string {
    return targets.find((t) => t.id === id)?.label ?? id;
  }
</script>

<section class="learn" aria-label={tr('learn.label')}>
  {#if loaded.loadErrors.length > 0}
    <ul class="errors" role="alert">
      {#each loaded.loadErrors as err (err.file)}
        <li>{tr('learn.fileSkipped').replace('{file}', err.file).replace('{reason}', err.reason)}</li>
      {/each}
    </ul>
  {/if}

  {#if !active}
    <div class="speed" role="group" aria-label={tr('learn.speed')}>
      <span class="dim">{tr('learn.speed')}</span>
      {#each SPEEDS as s (s.value)}
        <button type="button" class="btn" aria-pressed={speed === s.value} onclick={() => (speed = s.value)}>{tr(s.key)}</button>
      {/each}
    </div>
    <div class="chips" role="group" aria-label={tr('learn.choose')}>
      <button type="button" class="btn chip" aria-pressed={filter === 'all'} onclick={() => (filter = 'all')}>{tr('learn.all')}</button>
      {#each instrumentsWithLessons as inst (inst)}
        <button type="button" class="btn chip" aria-pressed={filter === inst} onclick={() => (filter = inst)}>{instLabel(inst)}</button>
      {/each}
    </div>
    <p class="dim hint">{tr('learn.hint')}</p>
    <ul class="lessons">
      {#each shown as { lesson, reason } (lesson.id)}
        <li class="lesson-card">
          <div>
            <strong>{lesson.title ?? lesson.id}</strong>
            <span class="level {levelOf(lesson)}">{tr(`learn.level.${levelOf(lesson)}`)}</span>
            {#if lesson.status === 'TBC'}<span class="tbc" title={tr('learn.tbcTitle')}>{tr('learn.tbc')}</span>{/if}
            <div class="dim">{tr('learn.lessonMeta').replace('{instrument}', instLabel(lesson.instrumentId)).replace('{count}', String(lesson.events.length)).replace('{seconds}', String(durationSec(lesson)))}</div>
            {#if lesson.note}<div class="dim">{lesson.note}</div>{/if}
            {#if reason}<div class="unavailable" role="note">{tr('learn.unavailable').replace('{reason}', reasonText(reason))}</div>{/if}
          </div>
          <button type="button" class="glow btn" disabled={reason !== null} onclick={() => start(lesson)}>
            {tr('learn.start')}
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <header class="bar">
      <button type="button" class="btn" onclick={back}>{tr('learn.back')}</button>
      <strong>{active.title ?? active.id}</strong>
      <span class="dim">{gradeCount}/{active.events.length}</span>
    </header>

    <div
      class="progress"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-valuenow={Math.round(progress * 100)}
      aria-label={tr('learn.progress')}
    >
      <div class="fill" style:width="{progress * 100}%"></div>
    </div>

    {#if phase === 'running'}
      <div class="metronome" aria-live="polite">
        <span class="beat" class:on={beatPulse} class:glow-pulse={beatPulse && presentation.glowPulse}></span>
        <span class="dim">
          {#if nowT < 0}{tr('learn.getReady').replace('{n}', String(Math.ceil(-nowT / 1000)))}{:else if upcoming}{tr('learn.next').replace('{target}', labelOf(upcoming.targetId))}{:else}{tr('learn.finishing')}{/if}
        </span>
        {#if lastFeedback}<span class="feedback {lastFeedback}">{tr(`learn.grade.${lastFeedback}`)}</span>{/if}
      </div>
    {/if}

    {#if phase === 'finished' && summary}
      <div class="summary" role="status">
        <h3>{tr('learn.result')}</h3>
        <p>{tr('learn.score').replace('{perfect}', String(summary.perfect)).replace('{good}', String(summary.good)).replace('{miss}', String(summary.miss)).replace('{total}', String(summary.total))}</p>
        <button type="button" class="glow btn" onclick={retry}>{tr('learn.retry')}</button>
      </div>
    {/if}

    <div class="real">
      {#if StageComp}
        <StageComp
          {groups}
          {presentation}
          onPlay={press}
          onRelease={release}
          onFail={onStageFail}
          lit={stageLit}
          dancers={{ mode: 'off', who: 'both' }}
          {reducedMotion}
          {tr}
        />
      {:else}
        <FallbackView targets={activeTargets} {presentation} onPlay={press} onRelease={release} lit={stageLit} {tr} />
      {/if}
    </div>
  {/if}
</section>

<style>
  .learn { padding: 1rem; display: grid; gap: 0.75rem; }
  .errors { color: #ff9b9b; margin: 0; padding-left: 1.2rem; }
  .speed { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
  .speed .btn[aria-pressed='true'] { border-color: var(--accent-hit); background: rgba(255, 200, 87, 0.15); }
  .lessons { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
  .lesson-card {
    display: flex; justify-content: space-between; align-items: center; gap: 1rem;
    background: var(--bg-elev); border-radius: 0.75rem; padding: 0.75rem 1rem;
  }
  .dim { color: var(--fg-dim); font-size: 0.9rem; }
  .tbc { margin-left: 0.5rem; font-size: 0.7rem; padding: 0 0.4rem; border: 1px solid var(--fg-dim); border-radius: 0.5rem; color: var(--fg-dim); }
  .unavailable { color: #ff9b9b; font-size: 0.9rem; }
  .btn {
    min-width: 44px; min-height: 44px; padding: 0.5rem 1rem; border-radius: 0.5rem;
    background: var(--bg-elev); color: var(--fg); border: 1px solid var(--fg-dim); cursor: pointer;
  }
  .btn:disabled { opacity: 0.4; cursor: not-allowed; }
  .bar { display: flex; align-items: center; gap: 1rem; }
  .progress { height: 0.5rem; background: var(--bg-elev); border-radius: 0.25rem; overflow: hidden; }
  .fill { height: 100%; background: var(--accent); }
  .metronome { display: flex; align-items: center; gap: 0.75rem; min-height: 2rem; }
  .beat { width: 1rem; height: 1rem; border-radius: 50%; background: var(--bg-elev); border: 1px solid var(--fg-dim); }
  .beat.on { background: var(--accent); border-color: var(--accent); }
  .feedback { font-weight: 600; text-transform: capitalize; }
  .feedback.perfect { color: var(--accent); }
  .feedback.good { color: var(--accent-hit); }
  .feedback.miss { color: #ff9b9b; }
  .summary { background: var(--bg-elev); border-radius: 0.75rem; padding: 0.75rem 1rem; }
  .summary h3 { margin: 0 0 0.25rem; }
  .real { position: relative; min-height: 46dvh; display: flex; flex-direction: column; }
  .real > :global(*) { flex: 1 1 auto; min-height: 46dvh; }
  .chips { display: flex; flex-wrap: nowrap; gap: 0.4rem; overflow-x: auto; padding-bottom: 0.2rem; }
  .chips .btn { flex: 0 0 auto; }
  .lesson-card > div { min-width: 0; }
  .lesson-card .dim { overflow-wrap: anywhere; }
  /* Narrow screens: the long note shows two lines, the full text is the tooltip. */
  @media (max-width: 700px) {
    .learn { padding: 0.5rem; }
    .lesson-card { padding: 0.6rem 0.7rem; gap: 0.6rem; }
    .lesson-card .dim:nth-of-type(2) { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .speed { flex-wrap: wrap; }
  }
  .chip[aria-pressed='true'], .speed .btn[aria-pressed='true'] { border-color: var(--accent-hit); background: rgba(255, 200, 87, 0.15); }
  .hint { margin: 0; }
  .level { margin-left: 0.5rem; font-size: 0.7rem; padding: 0 0.45rem; border-radius: 0.5rem; border: 1px solid var(--accent); color: var(--accent); }
  .level.starter { border-color: #7ee0a1; color: #7ee0a1; }
</style>
