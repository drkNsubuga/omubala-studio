import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildSong, songWindow, addClip, removeClip, moveClip, setRepeats, MAX_CLIPS, MAX_REPEATS, type SongClip } from './song';
import type { Take } from './take';
import type { Layer } from './looper';

const take = (id: number, dur: number): Take => ({ id, durationMs: dur, events: [{ t: 0, targetId: 'a', type: 'down' }, { t: dur / 2, targetId: 'a', type: 'up' }] });
const layer: Layer = { id: 1, muted: false, events: [{ t: 10, targetId: 'b', type: 'down' }, { t: 20, targetId: 'b', type: 'up' }] };

describe('Feature: arrange-dial-notation-i18n, Property 21: a song lays clips end to end without gaps, and every event falls inside its clip', () => {
  /** **Validates: song timeline** */
  it('holds', () => {
    const takes = [take(1, 1000), take(2, 1500)];
    const clipArb = fc.oneof(
      fc.record({ kind: fc.constant('take' as const), takeId: fc.constantFrom(1, 2, 9), repeats: fc.integer({ min: -2, max: 12 }) }),
      fc.record({ kind: fc.constant('loop' as const), repeats: fc.integer({ min: -2, max: 12 }) }),
    );
    fc.assert(
      fc.property(fc.array(clipArb, { maxLength: 10 }), fc.boolean(), (raw, loopOn) => {
        let clips: SongClip[] = [];
        raw.forEach((c, i) => (clips = addClip(clips, c, i + 1)));
        const s = buildSong(clips, takes, loopOn ? [layer] : [], 2400);
        let prev = 0;
        for (const seg of s.segments) {
          expect(seg.startMs).toBe(prev);
          expect(seg.endMs).toBeGreaterThan(seg.startMs);
          prev = seg.endMs;
        }
        expect(s.durationMs).toBe(prev);
        for (const e of s.events) {
          expect(e.atMs).toBeGreaterThanOrEqual(0);
          expect(e.atMs).toBeLessThan(s.durationMs + 1e-9);
        }
        for (let i = 1; i < s.events.length; i++) expect(s.events[i].atMs).toBeGreaterThanOrEqual(s.events[i - 1].atMs);
        // consecutive windows return every event once
        let n = 0;
        for (let a = 0; a < s.durationMs + 500; a += 300) n += songWindow(s, a, a + 300).length;
        expect(n).toBe(s.events.length);
      }),
      { numRuns: 100 },
    );
  });
});

describe('song edits', () => {
  it('add, move, repeats, remove, limits', () => {
    let c: SongClip[] = [];
    c = addClip(c, { kind: 'take', takeId: 1, repeats: 1 }, 1);
    c = addClip(c, { kind: 'loop', repeats: 99 }, 2);
    expect(c[1].repeats).toBe(MAX_REPEATS);
    c = moveClip(c, 2, -1);
    expect(c.map((x) => x.id)).toEqual([2, 1]);
    expect(moveClip(c, 2, -1)).toEqual(c);
    c = setRepeats(c, 1, 3);
    expect(c[1].repeats).toBe(3);
    c = removeClip(c, 2);
    expect(c.map((x) => x.id)).toEqual([1]);
    let many: SongClip[] = [];
    for (let i = 0; i < MAX_CLIPS + 3; i++) many = addClip(many, { kind: 'loop', repeats: 1 }, i);
    expect(many).toHaveLength(MAX_CLIPS);
  });
  it('a take repeated twice doubles its length and its events', () => {
    const s = buildSong([{ id: 1, kind: 'take', takeId: 1, repeats: 2 }], [take(1, 1000)], [], 2400);
    expect(s.durationMs).toBe(2000);
    expect(s.events).toHaveLength(4);
    expect(s.events[2].atMs).toBe(1000);
  });
});
