import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { DANCE_START, LIMITS, DEG, stepState, dancePose, styleMix, cyclesPerBeat, liftFlex, type DanceState } from './dance-motion';

const arbState = fc.record({
  bpm: fc.double({ min: 40, max: 200, noNaN: true }),
  intensity: fc.double({ min: 0, max: 1, noNaN: true }),
  beat: fc.double({ min: 0, max: 1000, noNaN: true }),
  cycle: fc.double({ min: 0, max: 1000, noNaN: true }),
}) as fc.Arbitrary<DanceState>;

describe('Feature: omuziki-studio, Property 77: dance pose stays inside the guideline joint limits', () => {
  /** **Validates: dance guideline ranges** */
  it('holds', () => {
    fc.assert(
      fc.property(arbState, (s) => {
        const p = dancePose(s);
        expect(Math.abs(p.hipsYaw)).toBeLessThanOrEqual(LIMITS.hipsYaw * DEG + 1e-9);
        expect(Math.abs(p.hipsTilt)).toBeLessThanOrEqual(LIMITS.hipsTilt * DEG + 1e-9);
        for (const t of p.thigh) {
          expect(t).toBeGreaterThanOrEqual(LIMITS.kneeFlexMin * DEG - 1e-9);
          expect(t).toBeLessThanOrEqual(LIMITS.kneeFlexMax * DEG + 1e-9);
        }
        for (const f of p.footLift) {
          expect(f).toBeGreaterThanOrEqual(0);
          expect(f).toBeLessThanOrEqual(LIMITS.footLiftMax + 1e-9);
        }
        expect(p.elbow).toBeGreaterThanOrEqual(LIMITS.elbowMin * DEG - 1e-9);
        expect(p.elbow).toBeLessThanOrEqual(LIMITS.elbowMax * DEG + 1e-9);
        for (const a of p.armSwing) expect(Math.abs(a)).toBeLessThanOrEqual((12 + LIMITS.armSwing) * DEG + 1e-9);
        expect(p.drop).toBeGreaterThan(0);
        expect(p.drop).toBeLessThan(0.1);
      }),
      { numRuns: 100 },
    );
  });
});

describe('Feature: omuziki-studio, Property 78: torso and head stay steady while the hips move', () => {
  /** **Validates: counter-rotation guideline** */
  it('the residual yaw and tilt of head and chest are small', () => {
    fc.assert(
      fc.property(arbState, (s) => {
        const p = dancePose(s);
        const torsoYaw = p.hipsYaw + p.spineYaw + p.chestYaw;
        const headWorldYaw = torsoYaw + p.headYaw;
        expect(Math.abs(headWorldYaw)).toBeLessThanOrEqual(0.2 * Math.abs(p.hipsYaw) + 1e-9);
        const torsoTilt = p.hipsTilt + p.spineTilt + p.chestTilt;
        expect(Math.abs(torsoTilt + p.headTilt)).toBeLessThanOrEqual(0.2 * Math.abs(p.hipsTilt) + 1e-9);
        // Chest stays within about 12 degrees of upright even at the extreme hip yaw (plus shoulder twist).
        expect(Math.abs(torsoYaw)).toBeLessThanOrEqual(12 * DEG);
      }),
      { numRuns: 100 },
    );
  });
});

describe('Feature: omuziki-studio, Property 79: smoothing never jumps and phases never go backwards', () => {
  /** **Validates: smooth parameter interpolation** */
  it('a jump in the targets moves the state by a bounded step; phases are monotone', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ bpm: fc.double({ min: 0, max: 300, noNaN: true }), i: fc.double({ min: -1, max: 2, noNaN: true }), dt: fc.double({ min: -5, max: 500, noNaN: true }) }), { minLength: 1, maxLength: 60 }),
        (steps) => {
          let s: DanceState = { ...DANCE_START };
          for (const st of steps) {
            const n = stepState(s, st.bpm, st.i, st.dt);
            expect(n.beat).toBeGreaterThanOrEqual(s.beat);
            expect(n.cycle).toBeGreaterThanOrEqual(s.cycle);
            expect(n.intensity).toBeGreaterThanOrEqual(0);
            expect(n.intensity).toBeLessThanOrEqual(1);
            expect(n.bpm).toBeGreaterThanOrEqual(40);
            expect(n.bpm).toBeLessThanOrEqual(200);
            // One 100 ms step moves at most 15 percent of the way (bpm) / 33 percent (intensity).
            expect(Math.abs(n.bpm - s.bpm)).toBeLessThanOrEqual(0.15 * 160 + 1e-6);
            expect(Math.abs(n.intensity - s.intensity)).toBeLessThanOrEqual(0.33 + 1e-6);
            s = n;
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('dance motion examples', () => {
  it('pace blends from measured to rapid, and cycles per beat rise with it', () => {
    expect(styleMix(60)).toBe(0);
    expect(styleMix(200)).toBe(1);
    expect(cyclesPerBeat(80)).toBeLessThan(cyclesPerBeat(160));
    expect(styleMix(Number.NaN)).toBeGreaterThanOrEqual(0);
  });
  it('higher intensity gives bigger hip swing and a lower stance', () => {
    const base = { bpm: 100, beat: 0.5, cycle: 0.25 };
    const lo = dancePose({ ...base, intensity: 0.05 });
    const hi = dancePose({ ...base, intensity: 1 });
    expect(Math.abs(hi.hipsYaw)).toBeGreaterThan(Math.abs(lo.hipsYaw));
    expect(hi.drop).toBeGreaterThan(lo.drop);
    expect(hi.elbow).toBeLessThan(lo.elbow);
  });
  it('the accent peaks on the beat and fades', () => {
    const on = dancePose({ bpm: 100, intensity: 1, beat: 0, cycle: 0 }).accent;
    const off = dancePose({ bpm: 100, intensity: 1, beat: 0.6, cycle: 0 }).accent;
    expect(on).toBeGreaterThan(off);
  });
  it('liftFlex raises the foot by about the requested height', () => {
    const base = 20 * DEG;
    const L = 0.8;
    const d = liftFlex(base, 0.04, L);
    expect(L * (Math.cos(base) - Math.cos(base + d))).toBeCloseTo(0.04, 3);
    expect(liftFlex(base, 0, L)).toBe(0);
    expect(liftFlex(base, 0.04, 0)).toBe(0);
  });
});

import { clothStep, CLOTH_REST, CLOTH_LIMIT } from './dance-motion';
describe('Feature: omuziki-studio, Property 82: cloth follow-through is bounded and never pulls into the legs', () => {
  /** **Validates: secondary cloth without clipping** */
  it('holds', () => {
    const arbState2 = fc.record({
      bpm: fc.double({ min: 40, max: 200, noNaN: true }),
      intensity: fc.double({ min: 0, max: 1, noNaN: true }),
      beat: fc.double({ min: 0, max: 100, noNaN: true }),
      cycle: fc.double({ min: 0, max: 100, noNaN: true }),
    });
    fc.assert(
      fc.property(fc.array(arbState2, { minLength: 1, maxLength: 40 }), fc.double({ min: -1, max: 3, noNaN: true }), fc.double({ min: -50, max: 400, noNaN: true }), (states, swing, dt) => {
        let c = { ...CLOTH_REST };
        for (const st of states) {
          c = clothStep(c, dancePose(st), swing, dt);
          const limit = CLOTH_LIMIT * 1.5 + 1e-9;
          expect(Math.abs(c.tilt)).toBeLessThanOrEqual(limit);
          expect(Math.abs(c.pitch)).toBeLessThanOrEqual(limit);
          expect(c.flare).toBeGreaterThanOrEqual(1 - 1e-9);
          expect(c.flare).toBeLessThanOrEqual(1.09);
        }
      }),
      { numRuns: 100 },
    );
  });
  it('rigid cloth (swing 0) does not move', () => {
    const c = clothStep({ ...CLOTH_REST }, dancePose({ bpm: 120, intensity: 1, beat: 0, cycle: 0.2 }), 0, 50);
    expect(Math.abs(c.tilt)).toBeLessThan(1e-12);
    expect(c.flare).toBeCloseTo(1, 12);
  });
});
