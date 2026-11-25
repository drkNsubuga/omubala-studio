/**
 * Sound engine: owns the AudioContext, master gain and voice pool, and maps
 * Targets to the synth factories (Requirements 3.1, 3.2, 3.5).
 */
import { loadTargets, tunings, type Target } from '../instruments';
import { nextAudioState, type AudioCtxState } from './audio-state';
import { createDrumVoice } from './synth/drum';
import { createHeldPipeVoice, ENKWANZI_PRESET, FLUTE_PRESET } from './synth/held-pipe';
import { ADUNGU_PRESET, AKOGO_PRESET, createPluckVoice } from './synth/pluck';
import { createXylophoneVoice } from './synth/xylophone';
import { VoicePool, type Voice } from './voice-pool';

/**
 * Synthesis pitches for drums, a sound-design choice only, not a tuning
 * claim (drums have no freqHz in Tuning_Data).
 */
const DRUM_SYNTH_HZ: Record<string, number> = {
  'drum-low': 80,
  'drum-mid': 130,
  'drum-high': 200,
};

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
  playTarget(id: string, pos?: HitPosition): Voice | null;
  releaseTarget(id: string): void;
}

export function createEngine(targets?: readonly Target[]): Engine {
  const ctx = new AudioContext({ latencyHint: 'interactive' });
  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.8;
  masterGain.connect(ctx.destination);

  const byId = new Map<string, Target>(
    (targets ?? loadTargets(tunings).targets).map((t) => [t.id, t]),
  );
  const pool = new VoicePool();
  const held = new Map<string, Voice>();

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

  function makeVoice(t: Target): Voice | null {
    const f = t.freqHz;
    switch (t.instrumentId) {
      case 'drum-low':
      case 'drum-mid':
      case 'drum-high':
        return createDrumVoice(
          ctx, masterGain, t.id, DRUM_SYNTH_HZ[t.instrumentId],
          t.zone === 'edge' ? 'edge' : 'centre',
        );
      case 'xylophone':
        return f === undefined ? null : createXylophoneVoice(ctx, masterGain, t.id, f);
      case 'adungu':
        return f === undefined ? null : createPluckVoice(ctx, masterGain, t.id, f, ADUNGU_PRESET);
      case 'akogo':
        return f === undefined ? null : createPluckVoice(ctx, masterGain, t.id, f, AKOGO_PRESET);
      case 'flute':
        return f === undefined ? null : createHeldPipeVoice(ctx, masterGain, t.id, f, FLUTE_PRESET);
      case 'enkwanzi':
        return f === undefined ? null : createHeldPipeVoice(ctx, masterGain, t.id, f, ENKWANZI_PRESET);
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
    playTarget(id, _pos) {
      const t = byId.get(id);
      if (!t) return null;
      if (t.freqHz === undefined && !(t.instrumentId in DRUM_SYNTH_HZ)) return null;
      // A re-trigger of a held note replaces the previous voice.
      const prev = held.get(id);
      if (prev) {
        pool.release(prev);
        held.delete(id);
      }
      const voice = pool.trigger(id, () => makeVoice(t) as Voice);
      if (t.instrumentId === 'flute' || t.instrumentId === 'enkwanzi') {
        held.set(id, voice);
      }
      return voice;
    },
    releaseTarget(id) {
      const v = held.get(id);
      if (!v) return;
      held.delete(id);
      pool.release(v);
    },
  };
}
