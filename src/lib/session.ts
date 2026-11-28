/** Session controller: joins Transport, Scheduler, Replay sink, Takes, Loop layers, and the Recorder. */
import type { Engine } from './audio/engine';
import { createReplaySink, type ReplaySink } from './audio/replay-sink';
import { createScheduler, type Scheduler, type SchedulerSource } from './audio/scheduler';
import {
  DEFAULT_EXPORT_REPEATS, MAX_LAYERS, addLayer, barMs, buildLayer, clampBars, clampBpm, clearLayers, clickTimes,
  deleteLayer, exportDurationMs, latencyOffsetMs, loopLengthMs, loopPositionLabel, scheduleWindow, toggleMute,
  type Division, type Layer, type ScheduledEvent,
} from './looper';
import { loadLoopSet, saveLoopSet } from './loop-store';
import { addClip, buildSong, moveClip, removeClip, setRepeats, songWindow, EXPORT_SONG_TAIL_MS, type SongClip } from './song';
import type { PickerId } from './picker';
import type { Recorder, shareOrDownload as ShareFn } from './recorder';
import {
  addTake, beginDraft, eventsBetween, finishDraft, isDraftFull, neededPickers, planActivation, recordEvent,
  type Take, type TakeDraft,
} from './take';
import { IDLE, formatTakePosition, positionAt, transport, type TransportAction, type TransportMode, type TransportState } from './transport';

export const UI_TICK_MS = 250;

export interface SessionDeps {
  engine: Engine;
  createRecorder: (ctx: AudioContext, master: AudioNode) => Recorder;
  shareOrDownload: typeof ShareFn;
  /** Saves a file straight to the device (time-stamped name). Falls back to share-or-download when missing. */
  downloadFile?: (blob: Blob, baseName: string) => void;
  setLit(targetId: string, on: boolean): void;
  getActive(): PickerId[];
  setActive(ids: PickerId[]): void;
  pickerOf(targetId: string): PickerId | undefined;
  storage?: Storage;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
}
export interface SessionState {
  source: 'take' | 'loop' | 'song';
  mode: TransportMode;
  positionMs: number;
  positionLabel: string;
  takes: { id: number; durationMs: number; eventCount: number; hasBlob: boolean }[];
  currentTakeId: number | null;
  loop: {
    bpm: number; bars: 1 | 2 | 4; quantize: Division; click: boolean;
    layers: { id: number; muted: boolean; eventCount: number }[];
    phase: 'off' | 'countIn' | 'recording'; exporting: boolean; exportRepeats: number; locked: boolean;
  };
  /** Song timeline: clips in order with their start and length. */
  song: { clips: { id: number; kind: 'take' | 'loop'; takeId?: number; repeats: number; startMs: number; durMs: number }[]; durationMs: number; exporting: boolean };
  notice: '' | 'take.full' | 'take.undisplayed' | 'loop.limit';
}
export interface Session {
  readonly state: SessionState;
  subscribe(cb: (s: SessionState) => void): () => void;
  noteDown(targetId: string): void;
  noteUp(targetId: string): void;
  setSource(s: 'take' | 'loop' | 'song'): void;
  record(): void;
  play(): void;
  pause(): void;
  toggle(): void;
  stop(): Promise<void>;
  selectTake(id: number): void;
  shareTake(): Promise<void>;
  downloadTake(): void;
  setBpm(x: number): void;
  setBars(x: number): void;
  setQuantize(d: Division): void;
  setClick(on: boolean): void;
  recordLayer(): void;
  toggleMute(id: number): void;
  deleteLayer(id: number): void;
  clearLayers(): void;
  exportMix(repeats?: number): Promise<void>;
  songAddTake(takeId: number): void;
  songAddLoop(): void;
  songRemove(id: number): void;
  songMove(id: number, dir: -1 | 1): void;
  songRepeats(id: number, repeats: number): void;
  exportSong(): Promise<void>;
  userChangedActive(): void;
  dispose(): void;
}

export function createSession(deps: SessionDeps): Session {
  const { engine } = deps;
  const setT = deps.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearT = deps.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const nowMs = () => engine.ctx.currentTime * 1000;

  let source: 'take' | 'loop' | 'song' = 'take';
  let clips: SongClip[] = [];
  let nextClipId = 1;
  let ts: TransportState = IDLE;
  let takes: Take[] = [];
  const blobs = new Map<number, Blob>();
  let nextTakeId = 1;
  let currentTakeId: number | null = null;
  let draft: TakeDraft | null = null;
  const stored = loadLoopSet(deps.storage);
  let bpm = stored.bpm;
  let bars: 1 | 2 | 4 = stored.bars;
  let quantizeDiv: Division = stored.quantize;
  let click = stored.click;
  let layers: Layer[] = stored.layers;
  let nextLayerId = layers.reduce((m, l) => Math.max(m, l.id + 1), 1);
  let phase: 'off' | 'countIn' | 'recording' = 'off';
  let rawLayer: { t: number; targetId: string; type: 'down' | 'up' }[] | null = null;
  let exporting = false;
  let exportRepeats = DEFAULT_EXPORT_REPEATS;
  let notice: SessionState['notice'] = '';
  let restoreSet: PickerId[] | null = null;
  let recorder: Recorder | null = null;
  let recordingBlobOk = true;
  let phaseTimer: unknown = null;
  let endTimer: unknown = null;
  let uiTimer: unknown = null;
  let disposed = false;
  const subs = new Set<(s: SessionState) => void>();

  const sink: ReplaySink = createReplaySink({
    engine,
    nowSec: () => engine.ctx.currentTime,
    setLit: deps.setLit,
    setTimer: setT,
    clearTimer: clearT,
  });
  const scheduler: Scheduler = createScheduler({
    nowSec: () => engine.ctx.currentTime,
    setTimer: setT,
    clearTimer: clearT,
    fire: (ev, when) => sink.fire(ev, when),
    onEnd: () => {
      void stop();
    },
  });

  const L = () => loopLengthMs(bpm, bars);
  const pos = () => (scheduler.running ? scheduler.positionMs() : positionAt(ts, nowMs()));
  const act = (a: TransportAction) => {
    ts = transport(ts, a, nowMs());
  };
  const clearTimers = () => {
    if (phaseTimer !== null) clearT(phaseTimer);
    if (endTimer !== null) clearT(endTimer);
    phaseTimer = endTimer = null;
  };
  const saveLoop = () => saveLoopSet({ bpm, bars, quantize: quantizeDiv, click, layers }, deps.storage);
  const getRecorder = () => (recorder ??= deps.createRecorder(engine.ctx, engine.masterGain));
  const currentTake = () => takes.find((t) => t.id === currentTakeId) ?? null;

  function snapshot(): SessionState {
    const p = pos();
    const take = currentTake();
    let positionLabel: string;
    const song = buildSong(clips, takes, layers, L());
    if (source === 'take') positionLabel = formatTakePosition(ts.mode === 'idle' ? 0 : p, take?.durationMs ?? 0);
    else if (source === 'song') positionLabel = formatTakePosition(ts.mode === 'idle' ? 0 : p, song.durationMs);
    else {
      const l = loopPositionLabel(ts.mode === 'idle' ? 0 : p, bpm, bars);
      positionLabel = l.countIn !== null ? `Count-in ${l.countIn}` : `Bar ${l.bar}, Beat ${l.beat}`;
    }
    return {
      source,
      mode: ts.mode,
      positionMs: p,
      positionLabel,
      takes: takes.map((t) => ({ id: t.id, durationMs: t.durationMs, eventCount: t.events.length, hasBlob: blobs.has(t.id) })),
      currentTakeId,
      loop: {
        bpm, bars, quantize: quantizeDiv, click,
        layers: layers.map((l) => ({ id: l.id, muted: l.muted, eventCount: l.events.length })),
        phase, exporting, exportRepeats,
        locked: layers.length > 0 || phase !== 'off' || exporting,
      },
      song: {
        clips: clips.flatMap((c) => {
          const seg = song.segments.find((g) => g.clipId === c.id);
          return seg ? [{ id: c.id, kind: c.kind, takeId: c.kind === 'take' ? c.takeId : undefined, repeats: c.repeats, startMs: seg.startMs, durMs: seg.endMs - seg.startMs }] : [];
        }),
        durationMs: song.durationMs,
        exporting: exporting && source === 'song',
      },
      notice,
    };
  }
  let snap = snapshot();
  function emit() {
    snap = snapshot();
    subs.forEach((cb) => cb(snap));
    if (ts.mode !== 'idle' && uiTimer === null && !disposed) {
      uiTimer = setT(() => {
        uiTimer = null;
        emit();
      }, UI_TICK_MS);
    }
  }

  const takeSource = (t: Take): SchedulerSource => ({
    window: (a, b) =>
      eventsBetween(t.events, a, b).map((e) => ({ atMs: e.t, kind: e.type, targetId: e.targetId })),
    endMs: t.durationMs,
  });
  const loopSource = (withClicks: boolean): SchedulerSource => ({
    window: (a, b) => {
      const ev: ScheduledEvent[] = scheduleWindow(layers, L(), 0, a, b);
      if (withClicks) {
        for (const c of clickTimes(bpm, a, b, 0)) if (click || c.atMs < 0) ev.push(c);
      }
      return ev.sort((x, y) => x.atMs - y.atMs);
    },
    endMs: null,
  });

  function restore() {
    if (restoreSet) deps.setActive(restoreSet);
    restoreSet = null;
  }
  function halt() {
    clearTimers();
    scheduler.stop();
    sink.releaseAll();
    phase = 'off';
    rawLayer = null;
  }

  async function stop(): Promise<void> {
    const mode = ts.mode;
    if (mode === 'recording' && source === 'take' && draft) {
      const d = draft;
      const endMs = nowMs();
      draft = null;
      act({ type: 'stop' });
      let blob: Blob | undefined;
      if (recorder?.isRecording) {
        try {
          blob = await recorder.stop();
        } catch {
          blob = undefined;
        }
      }
      const take = finishDraft(d, endMs, nextTakeId++);
      takes = addTake(takes, take);
      for (const id of [...blobs.keys()]) if (!takes.some((t) => t.id === id)) blobs.delete(id);
      if (blob) blobs.set(take.id, blob);
      currentTakeId = take.id;
      emit();
      return;
    }
    const wasExporting = exporting;
    exporting = false;
    halt();
    act({ type: 'stop' });
    if (wasExporting && recorder?.isRecording) {
      try {
        await recorder.stop(); // discard
      } catch {
        /* nothing captured */
      }
    }
    restore();
    emit();
  }

  const songSource = (): SchedulerSource => {
    const song = buildSong(clips, takes, layers, L());
    return { window: (a, b) => songWindow(song, a, b), endMs: song.durationMs };
  };
  function startPlayback(from: number) {
    if (source === 'song') {
      if (buildSong(clips, takes, layers, L()).durationMs <= 0) return false;
      scheduler.start(from, songSource());
      return true;
    }
    if (source === 'take') {
      const t = currentTake();
      if (!t) return false;
      scheduler.start(from, takeSource(t));
    } else scheduler.start(from, loopSource(true));
    return true;
  }

  function recordTake() {
    if (ts.mode === 'recording' || exporting) return;
    halt();
    notice = '';
    act({ type: 'record' });
    draft = beginDraft(nowMs());
    recordingBlobOk = true;
    try {
      getRecorder().start();
    } catch {
      recordingBlobOk = false;
    }
    emit();
  }

  function recordLayer() {
    if (ts.mode === 'recording' || exporting) return;
    if (layers.length >= MAX_LAYERS) {
      notice = 'loop.limit';
      emit();
      return;
    }
    halt();
    restore();
    notice = '';
    const bar = barMs(bpm);
    act({ type: 'record', fromMs: -bar });
    phase = 'countIn';
    rawLayer = null;
    scheduler.start(-bar, loopSource(true));
    phaseTimer = setT(() => {
      phase = 'recording';
      rawLayer = [];
      emit();
    }, bar + 50);
    endTimer = setT(finishLayer, bar + L() + 60);
    emit();
  }

  function finishLayer() {
    if (phase !== 'recording' || !rawLayer) return;
    const built = buildLayer(rawLayer, bpm, bars, quantizeDiv);
    const r = addLayer(layers, built, nextLayerId);
    rawLayer = null;
    phase = 'off';
    clearTimers();
    act({ type: 'recordEnd' });
    if (r.added) {
      nextLayerId++;
      layers = r.layers;
      // Events of the new Layer inside the span already handed to the scheduler.
      const p = scheduler.positionMs();
      const cur = scheduler.cursorMs();
      const now = engine.ctx.currentTime;
      const newer = layers[layers.length - 1];
      for (const ev of scheduleWindow([newer], L(), 0, p, cur)) sink.fire(ev, now + (ev.atMs - p) / 1000);
      saveLoop();
    }
    emit();
  }

  function pushRaw(targetId: string, type: 'down' | 'up') {
    if (phase !== 'recording' || !rawLayer) return;
    const p = scheduler.positionMs();
    if (p >= L()) {
      finishLayer();
      return;
    }
    const t = p - latencyOffsetMs(engine.ctx.outputLatency, engine.ctx.baseLatency);
    if (t >= 0) rawLayer.push({ t, targetId, type });
  }

  async function exportMix(repeats = exportRepeats): Promise<void> {
    if (exporting || ts.mode === 'recording' || !layers.some((l) => !l.muted)) return;
    exportRepeats = repeats;
    halt();
    restore();
    exporting = true;
    notice = '';
    try {
      getRecorder().start();
    } catch {
      exporting = false;
      emit();
      return;
    }
    act({ type: 'play' });
    scheduler.start(0, loopSource(false));
    emit();
    await new Promise<void>((resolve) => {
      endTimer = setT(resolve, exportDurationMs(bpm, bars, repeats) + 50);
      cancelExport = resolve;
    });
    cancelExport = null;
    if (!exporting) return; // stopped meanwhile: stop() already discarded the capture
    exporting = false;
    halt();
    act({ type: 'stop' });
    let blob: Blob | undefined;
    try {
      blob = await getRecorder().stop();
    } catch {
      blob = undefined;
    }
    emit();
    if (blob) {
      try {
        await deps.shareOrDownload(blob, 'omubala-loop');
      } catch {
        /* share dismissed */
      }
    }
  }
  let cancelExport: (() => void) | null = null;

  async function exportSong(): Promise<void> {
    const song = buildSong(clips, takes, layers, L());
    if (exporting || ts.mode === 'recording' || song.durationMs <= 0) return;
    halt();
    restore();
    exporting = true;
    try {
      getRecorder().start();
    } catch {
      exporting = false;
      emit();
      return;
    }
    act({ type: 'play' });
    scheduler.start(0, { window: (a, b) => songWindow(song, a, b), endMs: null });
    emit();
    await new Promise<void>((resolve) => {
      endTimer = setT(resolve, song.durationMs + EXPORT_SONG_TAIL_MS);
      cancelExport = resolve;
    });
    cancelExport = null;
    if (!exporting) return;
    exporting = false;
    halt();
    act({ type: 'stop' });
    let blob: Blob | undefined;
    try {
      blob = await getRecorder().stop();
    } catch {
      blob = undefined;
    }
    emit();
    if (blob) {
      try {
        await deps.shareOrDownload(blob, 'omubala-song');
      } catch {
        /* share dismissed */
      }
    }
  }
  const editSong = (next: SongClip[]) => {
    if (exporting || ts.mode === 'recording') return;
    clips = next;
    emit();
  };

  const api: Session = {
    get state() {
      return ts.mode === 'idle' ? snap : snapshot();
    },
    subscribe(cb) {
      subs.add(cb);
      cb(snap);
      return () => subs.delete(cb);
    },
    noteDown(targetId) {
      if (ts.mode !== 'recording') return;
      if (source === 'take' && draft) {
        draft = recordEvent(draft, nowMs(), targetId, 'down');
        if (isDraftFull(draft, nowMs())) {
          notice = 'take.full';
          void stop();
        }
      } else pushRaw(targetId, 'down');
    },
    noteUp(targetId) {
      if (ts.mode !== 'recording') return;
      if (source === 'take' && draft) draft = recordEvent(draft, nowMs(), targetId, 'up');
      else pushRaw(targetId, 'up');
    },
    setSource(s) {
      if (ts.mode !== 'idle' || exporting) return;
      source = s;
      emit();
    },
    record() {
      if (source === 'loop') recordLayer();
      else recordTake();
    },
    play() {
      if (ts.mode === 'recording' || ts.mode === 'playing' || exporting) return;
      notice = '';
      const fromIdle = ts.mode === 'idle';
      if (fromIdle && (source === 'take' || source === 'song')) {
        const evs = source === 'take' ? currentTake()?.events : buildSong(clips, takes, layers, L()).events.filter((e) => e.kind === 'down').map((e) => ({ t: e.atMs, targetId: e.targetId as string, type: 'down' as const }));
        if (!evs) return;
        const plan = planActivation(deps.getActive(), neededPickers(evs, deps.pickerOf));
        if (!plan.unchanged) {
          restoreSet = deps.getActive();
          deps.setActive(plan.active);
          if (plan.undisplayed.length) notice = 'take.undisplayed';
        }
      }
      const from = fromIdle ? 0 : ts.posMs;
      if (!startPlayback(from)) return;
      act({ type: 'play' });
      emit();
    },
    pause() {
      if (ts.mode !== 'playing' || exporting) return;
      const p = scheduler.pause();
      sink.releaseAll();
      ts = { mode: 'paused', posMs: p, sinceMs: nowMs() };
      emit();
    },
    toggle() {
      if (ts.mode === 'playing') api.pause();
      else if (ts.mode === 'idle' || ts.mode === 'paused') api.play();
    },
    stop() {
      if (cancelExport) cancelExport();
      return stop();
    },
    selectTake(id) {
      if (takes.some((t) => t.id === id) && ts.mode === 'idle') {
        currentTakeId = id;
        emit();
      }
    },
    async shareTake() {
      const b = currentTakeId === null ? undefined : blobs.get(currentTakeId);
      if (!b) return;
      try {
        await deps.shareOrDownload(b, 'omubala-take');
      } catch {
        /* share dismissed */
      }
    },
    downloadTake() {
      const b = currentTakeId === null ? undefined : blobs.get(currentTakeId);
      if (b && deps.downloadFile) deps.downloadFile(b, 'omubala-take');
      else void api.shareTake();
    },
    setBpm(x) {
      if (snap.loop.locked) return;
      bpm = clampBpm(x);
      saveLoop();
      emit();
    },
    setBars(x) {
      if (snap.loop.locked) return;
      bars = clampBars(x);
      saveLoop();
      emit();
    },
    setQuantize(d) {
      quantizeDiv = d === 16 ? 16 : 'off';
      saveLoop();
      emit();
    },
    setClick(on) {
      click = on;
      saveLoop();
      emit();
    },
    recordLayer,
    toggleMute(id) {
      const l = layers.find((x) => x.id === id);
      layers = toggleMute(layers, id);
      if (l) sink.releaseTargets([...new Set(l.events.map((e) => e.targetId))]);
      saveLoop();
      emit();
    },
    deleteLayer(id) {
      const l = layers.find((x) => x.id === id);
      layers = deleteLayer(layers, id);
      if (l) sink.releaseTargets([...new Set(l.events.map((e) => e.targetId))]);
      saveLoop();
      emit();
    },
    clearLayers() {
      const ids = layers.flatMap((l) => l.events.map((e) => e.targetId));
      layers = clearLayers();
      sink.releaseTargets([...new Set(ids)]);
      saveLoop();
      emit();
    },
    exportMix,
    exportSong,
    songAddTake(takeId) {
      if (takes.some((t) => t.id === takeId)) editSong(addClip(clips, { kind: 'take', takeId, repeats: 1 }, nextClipId++));
    },
    songAddLoop() {
      editSong(addClip(clips, { kind: 'loop', repeats: 2 }, nextClipId++));
    },
    songRemove: (id) => editSong(removeClip(clips, id)),
    songMove: (id, dir) => editSong(moveClip(clips, id, dir)),
    songRepeats: (id, n) => editSong(setRepeats(clips, id, n)),
    userChangedActive() {
      restoreSet = null;
      if (notice === 'take.undisplayed') notice = '';
      emit();
    },
    dispose() {
      disposed = true;
      halt();
      if (uiTimer !== null) clearT(uiTimer);
      recorder?.dispose();
      subs.clear();
    },
  };
  return api;
}
