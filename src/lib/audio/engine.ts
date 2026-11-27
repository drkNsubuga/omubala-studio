/**
 * Sound engine: owns the AudioContext, master gain and voice pool, and maps
 * Targets to the synth factories (Requirements 3.1, 3.2, 3.5).
 */
import { loadTargets, tunings, type Target } from '../instruments';
import { nextAudioState, type AudioCtxState } from './audio-state';
import { drumParams } from './drum-params';
import { createDrumVoice } from './synth/drum';
import { analyzeGroove, scheduleResponse, GROOVE_WINDOW_MS, type Groove, type Hit, type SingerPlan } from '../groove';
import { createHeldPipeVoice, ENKWANZI_PRESET, FLUTE_PRESET } from './synth/held-pipe';
import { ADUNGU_PRESET, AKOGO_PRESET, createPluckVoice } from './synth/pluck';
import { createSingerPool, createSingerVoice } from './synth/singers';
import { createBowedVoice } from './synth/bowed';
import { createShakerVoice } from './synth/shaker';
import { createXylophoneVoice } from './synth/xylophone';
import { VoicePool, type Voice } from './voice-pool';

/** Optional normalised touch position within the Target (reserved). */
export interface HitPosition {
  x: number;
  y: number;
}

export interface Engine {
  readonly ctx: AudioContext;
  /** Pass to createRecorder(ctx, masterGain). */
  readonly masterGain: GainNode;
  /** 'suspended' means the UI should show "Tap to start". */
  readonly state: AudioCtxState;
  onStateChange(cb: (s: AudioCtxState) => void): () => void;
  /** Call on the first user gesture. */
  resume(): Promise<void>;
  /** `when` is in AudioContext seconds; later than now schedules the sound. */
  playTarget(id: string, pos?: HitPosition, when?: number): Voice | null;
  releaseTarget(id: string, when?: number): void;
  /** 20 ms click blip on a separate output that the Recorder does not capture. */
  playClick(accent: boolean, when?: number): void;
  /** Clears deferred hit-log timers of scheduled hits. */
  cancelScheduled(): void;
  /** Groove of the last 4 s of played Targets (for the Ghost_Dancer). */
  getGroove(nowMs: number): Groove;
  /** Ms since the last played Target, or Infinity when none is in the log. */
  msSinceLastHit(nowMs: number): number;
  /** Turn Background_Singers on or off. Off cancels any pending response. */
  setSingers(on: boolean): void;
  readonly singersEnabled: boolean;
}

/** Background_Singers start off; the user turns them on in Settings. */
export const SINGERS_DEFAULT = false;

/** Pure timer decision: delay in ms until the response starts, with its plan, or null. */
export function planResponseTimer(
  hits: readonly Hit[],
  nowMs: number,
): { delayMs: number; plan: SingerPlan } | null {
  const plan = scheduleResponse(analyzeGroove(hits, nowMs), nowMs);
  return plan ? { delayMs: Math.max(0, plan.startT - nowMs), plan } : null;
}

export interface EngineOptions {
  /** Polyphony limit (default 16). Weaker phones use fewer voices. */
  maxVoices?: number;
  /** Background-singer voices per phrase (default 5). */
  chorusSize?: number;
}
export function createEngine(targets?: readonly Target[], options: EngineOptions = {}): Engine {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.8;
  masterGain.connect(ctx.destination);

  const byId = new Map<string, Target>(
    (targets ?? loadTargets(tunings).targets).map((t) => [t.id, t]),
  );
  const pool = new VoicePool(options.maxVoices ?? 16);
  const held = new Map<string, Voice>();
  let bowed: { hz: number; t: number } | null = null;
  const singerPool = createSingerPool();
  let singersOn = SINGERS_DEFAULT;
  let hitLog: Hit[] = [];
  let responseTimer: ReturnType<typeof setTimeout> | undefined;
  const cancelResponse = () => {
    if (responseTimer !== undefined) clearTimeout(responseTimer);
    responseTimer = undefined;
  };
  const nowMs = () => performance.now();
  const clickGain = ctx.createGain();
  clickGain.gain.value = 0.5;
  clickGain.connect(ctx.destination);
  const deferred = new Set<ReturnType<typeof setTimeout>>();

  function recordHit(t: Target) {
    const now = nowMs();
    hitLog.push({ t: now, instrumentId: t.instrumentId });
    hitLog = hitLog.filter((h) => h.t > now - GROOVE_WINDOW_MS);
    if (!t.instrumentId.startsWith('drum-')) return;
    cancelResponse();
    if (!singersOn) return;
    const r = planResponseTimer(hitLog, now);
    if (!r) return;
    const { plan } = r;
    // Any later drum hit cancels this timer, so it only fires if the gap stayed clear.
    responseTimer = setTimeout(() => {
      responseTimer = undefined;
      if (!singersOn) return;
      singerPool.trigger('singer', () => createSingerVoice(ctx, masterGain, plan, ctx.currentTime, options.chorusSize));
    }, r.delayMs);
  }

  let state: AudioCtxState = ctx.state === 'running' ? 'running' : 'suspended';
  const listeners = new Set<(s: AudioCtxState) => void>();
  const setState = (s: AudioCtxState) => {
    if (s === state) return;
    state = s;
    listeners.forEach((cb) => cb(s));
  };
  ctx.addEventListener('statechange', () => {
    setState(ctx.state === 'running' ? 'running' : nextAudioState(state, 'suspend'));
  });

  function makeVoice(t: Target, when?: number): Voice | null {
    const f = t.freqHz;
    if (t.instrumentId.startsWith('drum-')) {
      // Unknown or rejected drum: play nothing.
      const dp = drumParams.get(t.instrumentId);
      if (!dp) return null;
      return createDrumVoice(ctx, masterGain, t.id, dp, t.zone === 'edge' ? 'edge' : 'centre', 1, when);
    }
    switch (t.instrumentId) {
      case 'xylophone':
        return f === undefined ? null : createXylophoneVoice(ctx, masterGain, t.id, f, when);
      case 'adungu':
        return f === undefined ? null : createPluckVoice(ctx, masterGain, t.id, f, ADUNGU_PRESET, when);
      case 'akogo':
        return f === undefined ? null : createPluckVoice(ctx, masterGain, t.id, f, AKOGO_PRESET, when);
      case 'flute':
        return f === undefined ? null : createHeldPipeVoice(ctx, masterGain, t.id, f, FLUTE_PRESET, when);
      case 'enkwanzi':
        return f === undefined ? null : createHeldPipeVoice(ctx, masterGain, t.id, f, ENKWANZI_PRESET, when);
      case 'endingidi':
        if (f === undefined) return null;
        {
          // Slide in from the last bowed note when it was played within 1.5 s.
          const at = when ?? ctx.currentTime;
          const gap = bowed ? at - bowed.t : Infinity;
          const from = bowed && gap < 1.5 ? bowed.hz : undefined;
          bowed = { hz: f, t: at };
          return createBowedVoice(ctx, masterGain, t.id, f, when, from, gap);
        }
      case 'ensaasi':
        return f === undefined ? null : createShakerVoice(ctx, masterGain, t.id, f, when);
      default:
        return null;
    }
  }

  return {
    ctx,
    masterGain,
    get state() {
      return state;
    },
    onStateChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async resume() {
      if (ctx.state !== 'running') await ctx.resume();
      setState(nextAudioState(state, 'gesture'));
    },
    playTarget(id, _pos, when) {
      const t = byId.get(id);
      if (!t) return null;
      const isDrum = t.instrumentId.startsWith('drum-');
      if (isDrum ? !drumParams.has(t.instrumentId) : t.freqHz === undefined) return null;
      // A re-trigger of a held note replaces the previous voice.
      const prev = held.get(id);
      if (prev) {
        pool.release(prev);
        held.delete(id);
      }
      const voice = pool.trigger(id, () => makeVoice(t, when) as Voice);
      const wait = when === undefined ? 0 : (when - ctx.currentTime) * 1000;
      if (wait > 1) {
        const h = setTimeout(() => {
          deferred.delete(h);
          recordHit(t);
        }, wait);
        deferred.add(h);
      } else recordHit(t);
      if (t.instrumentId === 'flute' || t.instrumentId === 'enkwanzi' || t.instrumentId === 'endingidi') {
        held.set(id, voice);
      }
      return voice;
    },
    releaseTarget(id, when) {
      const v = held.get(id);
      if (!v) return;
      held.delete(id);
      pool.release(v, undefined, when);
    },
    playClick(accent, when) {
      const t = when ?? ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = accent ? 1500 : 1000;
      g.gain.setValueAtTime(0.6, t);
      g.gain.linearRampToValueAtTime(0, t + 0.02);
      osc.connect(g).connect(clickGain);
      osc.start(t);
      osc.stop(t + 0.03);
    },
    cancelScheduled() {
      deferred.forEach((h) => clearTimeout(h));
      deferred.clear();
    },
    getGroove: (n) => analyzeGroove(hitLog, n),
    msSinceLastHit: (n) => (hitLog.length ? Math.max(0, n - hitLog[hitLog.length - 1].t) : Infinity),
    setSingers(on) {
      singersOn = on;
      if (!on) cancelResponse();
    },
    get singersEnabled() {
      return singersOn;
    },
  };
}
