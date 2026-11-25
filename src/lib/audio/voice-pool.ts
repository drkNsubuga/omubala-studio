/**
 * Voice pool: caps concurrent voices and evicts the oldest on overflow.
 * Pure bookkeeping, no AudioContext dependency (the factory creates Voices).
 */

/** Max concurrent voices (steering/tech.md). */
export const MAX_VOICES = 16;

/** Release fade applied to an evicted voice, in ms (steering/tech.md, ~15 ms). */
export const EVICT_RELEASE_MS = 15;

export interface Voice {
  /** Matches Target.id. */
  id: string;
  /** AudioContext.currentTime (or any monotonic clock) at trigger. */
  startedAt: number;
  stop(releaseMs?: number): void;
}

export class VoicePool {
  private active: Voice[] = [];

  /**
   * Create a voice via `factory` and track it. If this would exceed
   * MAX_VOICES, the voice with the smallest `startedAt` is stopped with a
   * short release fade and removed first.
   * `targetId` is the id of the Target being triggered; the factory's voice
   * is expected to carry the same id.
   */
  trigger(targetId: string, factory: () => Voice): Voice {
    while (this.active.length >= MAX_VOICES) {
      this.evictOldest();
    }
    const voice = factory();
    if (voice.id !== targetId) {
      voice.id = targetId;
    }
    this.active.push(voice);
    return voice;
  }

  /** Stop a voice (e.g. on pointer/key release) and drop it from the pool. */
  release(voice: Voice, releaseMs?: number): void {
    const i = this.active.indexOf(voice);
    if (i === -1) return;
    this.active.splice(i, 1);
    voice.stop(releaseMs);
  }

  get activeVoices(): readonly Voice[] {
    return this.active;
  }

  private evictOldest(): void {
    let oldestIdx = 0;
    for (let i = 1; i < this.active.length; i++) {
      if (this.active[i].startedAt < this.active[oldestIdx].startedAt) {
        oldestIdx = i;
      }
    }
    const [oldest] = this.active.splice(oldestIdx, 1);
    oldest.stop(EVICT_RELEASE_MS);
  }
}
