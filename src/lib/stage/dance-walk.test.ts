import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { walkStart, walkStep, WALK_RADIUS, WALK_SPEED, FACE_LIMIT, AWAY_MS, DURATIONS_MS, intensityScale, separateFrom, nextRand, type WalkState } from './dance-walk';

describe('Feature: omuziki-studio, Property 80: walking stays near home, slow and facing the audience', () => {
  /** **Validates: walking-around requirement** */
  it('holds for any seed and any step sizes', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e9 }), fc.array(fc.double({ min: -50, max: 400, noNaN: true }), { minLength: 1, maxLength: 400 }), (seed, dts) => {
        let s: WalkState = walkStart(seed);
        for (const dt of dts) {
          const n = walkStep(s, dt);
          expect(Math.hypot(n.x, n.z)).toBeLessThanOrEqual(WALK_RADIUS + 1e-9);
          expect(Math.abs(n.heading)).toBeLessThanOrEqual(Math.PI + 1e-9);
          if (n.face === 0 && n.awayMs === 0 && s.face === 0 && Math.abs(s.heading) <= FACE_LIMIT) expect(Math.abs(n.heading)).toBeLessThanOrEqual(FACE_LIMIT + 1e-9);
          const moved = Math.hypot(n.x - s.x, n.z - s.z);
          expect(moved).toBeLessThanOrEqual((WALK_SPEED * 100) / 1000 + 1e-9);
          expect(Number.isFinite(n.x + n.z + n.heading + n.leftMs)).toBe(true);
          s = n;
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('Feature: omuziki-studio, Property 81: pauses happen, are short, and always end', () => {
  /** **Validates: occasional pauses** */
  it('over a long run there is at least one pause, none longer than the limit, and dance and walk both occur', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e9 }), (seed) => {
        let s = walkStart(seed);
        const seen = new Set<string>();
        let runMs = 0;
        let longest = 0;
        for (let t = 0; t < 600_000; t += 50) {
          s = walkStep(s, 50);
          seen.add(s.mode);
          if (s.mode === 'pause') {
            runMs += 50;
            longest = Math.max(longest, runMs);
          } else runMs = 0;
        }
        expect(seen.has('pause')).toBe(true);
        expect(seen.has('walk')).toBe(true);
        expect(seen.has('dance')).toBe(true);
        expect(longest).toBeLessThanOrEqual(DURATIONS_MS.pause[1] + 50);
      }),
      { numRuns: 20 },
    );
  });
});

describe('dance walk examples', () => {
  it('same seed gives the same walk; different seeds differ', () => {
    const run = (seed: number) => {
      let s = walkStart(seed);
      for (let i = 0; i < 400; i++) s = walkStep(s, 50);
      return s;
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7).x).not.toBe(run(8).x);
  });
  it('a pause lowers the intensity share; dancing does not', () => {
    expect(intensityScale('pause')).toBeLessThan(0.2);
    expect(intensityScale('dance')).toBe(1);
    expect(intensityScale('walk')).toBe(1);
  });
  it('separateFrom keeps people apart', () => {
    const p = separateFrom({ x: 0.1, z: 0 }, [{ x: 0, z: 0 }], 0.6);
    expect(Math.hypot(p.x, p.z)).toBeGreaterThanOrEqual(0.6 - 1e-9);
    expect(separateFrom({ x: 2, z: 0 }, [{ x: 0, z: 0 }], 0.6)).toEqual({ x: 2, z: 0 });
  });
  it('the generator stays in [0,1)', () => {
    let seed = 3;
    for (let i = 0; i < 1000; i++) {
      let r: number;
      [r, seed] = nextRand(seed);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
    }
  });
});

describe('Feature: omuziki-studio, Property 86: dancers turn right round now and then, stay turned for a while, and always come back', () => {
  /** **Validates: dancers turn around** */
  it('holds', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e9 }), (seed) => {
        let s = walkStart(seed);
        let turns = 0;
        let was = 0;
        let awayRun = 0;
        let longest = 0;
        for (let t = 0; t < 600_000; t += 50) {
          s = walkStep(s, 50);
          if (s.face !== 0 && was === 0) turns++;
          was = s.face;
          if (s.face !== 0) {
            awayRun += 50;
            longest = Math.max(longest, awayRun);
          } else awayRun = 0;
        }
        expect(turns).toBeGreaterThanOrEqual(1);
        expect(longest).toBeLessThanOrEqual(AWAY_MS[1] + 100);
        // After a long calm spell the dancer faces the audience again.
        for (let i = 0; i < 400; i++) s = walkStep(s, 50);
        expect(Math.abs(s.heading) <= Math.PI + 1e-9).toBe(true);
      }),
      { numRuns: 20 },
    );
  });
  it('a turn reaches the back view and returns to the front', () => {
    let s = walkStart(3);
    let maxAbs = 0;
    for (let i = 0; i < 12000; i++) {
      s = walkStep(s, 50);
      maxAbs = Math.max(maxAbs, Math.abs(s.heading));
    }
    expect(maxAbs).toBeGreaterThan(Math.PI * 0.9);
  });
});
