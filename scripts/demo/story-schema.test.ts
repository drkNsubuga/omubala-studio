import { describe, expect, it } from 'vitest';
import {
  BEAT_ORDER,
  checkAllBeatsPresent,
  checkBeatOrder,
  checkTargetDurationSum,
  checkVerticalEligibleSum,
  findMissingShotRefs,
  loadStoryScript,
  type Scene,
} from './story-schema';

const mk = (id: string, beat: Scene['beat'], ms = 10000, v = false): Scene => ({
  id, beat, voiceover: 'v', caption: 'c', shotRef: `shot-${id}`, targetDurationMs: ms, verticalEligible: v,
});
const full = BEAT_ORDER.map((b) => mk(b, b));

describe('story-schema', () => {
  it('accepts full ordered beats and rejects disorder / missing', () => {
    expect(checkBeatOrder(full).ok).toBe(true);
    expect(checkBeatOrder([full[1]!, full[0]!]).ok).toBe(false);
    expect(checkAllBeatsPresent(full).ok).toBe(true);
    expect(checkAllBeatsPresent(full.slice(1))).toEqual({ ok: false, missing: ['hook'] });
  });

  it('checks duration sums at the boundaries', () => {
    expect(checkTargetDurationSum([mk('a', 'hook', 175000)], 175000).ok).toBe(true);
    expect(checkTargetDurationSum([mk('a', 'hook', 175001)], 175000)).toEqual({ ok: false, totalMs: 175001 });
    expect(checkVerticalEligibleSum([mk('a', 'hook', 30000, true)], 30000, 45000).ok).toBe(true);
    expect(checkVerticalEligibleSum([mk('a', 'hook', 45001, true)], 30000, 45000).ok).toBe(false);
    expect(checkVerticalEligibleSum([mk('a', 'hook', 29999, true)], 30000, 45000).ok).toBe(false);
  });

  it('finds missing shot refs', () => {
    expect(findMissingShotRefs(full, new Set(['shot-hook']))).toHaveLength(6);
    expect(findMissingShotRefs(full, new Set(full.map((s) => s.shotRef)))).toEqual([]);
  });

  it('loads valid input and throws on schema violations', () => {
    const raw = { scenes: full, urls: { repo: 'r', live: 'l' } };
    expect(loadStoryScript(raw).scenes).toHaveLength(7);
    expect(() => loadStoryScript(null)).toThrow();
    expect(() => loadStoryScript({ ...raw, scenes: [{ ...full[0], beat: 'nope' }] })).toThrow();
    expect(() => loadStoryScript({ ...raw, scenes: [{ ...full[0], targetDurationMs: -1 }] })).toThrow();
  });
});
