import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { createScheduler, TICK_MS, LOOKAHEAD_MS, START_DELAY_S } from './scheduler';
import type { ScheduledEvent } from '../looper';
describe('Feature: omuziki-studio, Property 73: The scheduler fires every event once at anchor plus its time, within the lookahead', () => {
  /** **Validates: Requirements 23.7, 24.6, 24.7, 25.13** */
  it('holds', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 3000 }), { maxLength: 30 }),
        fc.array(fc.integer({ min: 5, max: 90 }), { minLength: 1, maxLength: 5 }),
        fc.integer({ min: 0, max: 500 }),
        (times, jitter, p0) => {
          let now = 10;
          const timers: { fn: () => void; due: number }[] = [];
          const fired: { ev: ScheduledEvent; when: number; firedAt: number }[] = [];
          const events: ScheduledEvent[] = times.sort((a, b) => a - b).map((atMs) => ({ atMs: atMs + p0, kind: 'down', targetId: 'a' }));
          let ended = 0;
          const s = createScheduler({
            nowSec: () => now,
            setTimer: (fn, ms) => { const h = { fn, due: now + ms / 1000 }; timers.push(h); return h; },
            clearTimer: (h) => { const i = timers.indexOf(h as never); if (i >= 0) timers.splice(i, 1); },
            fire: (ev, when) => fired.push({ ev, when, firedAt: now }),
            onEnd: () => ended++,
          });
          s.start(p0, { window: (a, b) => events.filter((e) => e.atMs >= a && e.atMs < b), endMs: 4000 });
          let step = 0;
          while (timers.length && now < 20) {
            const t = timers.shift()!;
            now = Math.max(now, t.due) + (jitter[step++ % jitter.length] - 5) / 1000;
            t.fn();
          }
          expect(fired.length).toBe(events.length);
          expect(ended).toBe(1);
          for (const f of fired) {
            expect(f.when).toBeCloseTo(10 + START_DELAY_S + (f.ev.atMs - p0) / 1000, 6);
            expect(f.when - f.firedAt).toBeLessThanOrEqual((LOOKAHEAD_MS + 100) / 1000 + 1e-6);
          }
          expect(TICK_MS).toBeGreaterThan(0);
        },
      ),
      { numRuns: 100 },
    );
  });
  it('pause returns the position and stops the timer', () => {
    let now = 0;
    const timers: unknown[] = [];
    const s = createScheduler({ nowSec: () => now, setTimer: (_f, _m) => { const h = {}; timers.push(h); return h; }, clearTimer: (h) => { timers.splice(timers.indexOf(h), 1); }, fire: () => {} });
    s.start(1000, { window: () => [], endMs: null });
    now = 0.55;
    expect(s.pause()).toBeCloseTo(1500, 3);
    expect(s.running).toBe(false);
    expect(timers.length).toBe(0);
  });
});
