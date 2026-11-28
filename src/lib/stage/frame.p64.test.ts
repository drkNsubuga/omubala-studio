// Feature: stage-fit-all-devices, Property 64: Full-scene fit keeps instruments and dancers in frame
// Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 1.6
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  CAMERA_FOV_DEG,
  CAMERA_PITCH_DEG,
  dancerExtentPoints,
  dancerGapForAspect,
  fitCameraToBox,
  fitCameraToPoints,
  frustumHalfWidthAt,
  projectToNdc,
  type Box,
  type V3,
} from './frame';
import { ARENA, DANCER_LIMIT, PITCH_MAX, PITCH_MIN } from './arrange';
import { BASE_DEPTH, BASE_FOOTPRINT, layoutSlots } from './layout';
import { placeDancers, type DancerMode, type DancerWho } from './dancers';

const MODES: DancerMode[] = ['lead', 'group'];
const WHOS: DancerWho[] = ['both', 'male', 'female'];
const HALF_DIAG = Math.hypot(BASE_FOOTPRINT, BASE_DEPTH) / 2; // rotation-safe half extent
const TALLEST = 1.15; // metres

const pitchArb = fc.oneof(
  fc.constant(CAMERA_PITCH_DEG),
  fc.double({ min: PITCH_MIN, max: PITCH_MAX, noNaN: true }),
);

const scenario = fc.record({
  aspect: fc.double({ min: 0.4, max: 3.0, noNaN: true }),
  pitch: pitchArb,
  n: fc.integer({ min: 1, max: 3 }),
  useSlots: fc.boolean(),
  moves: fc.array(
    fc.record({
      x: fc.double({ min: ARENA.minX, max: ARENA.maxX, noNaN: true }),
      z: fc.double({ min: ARENA.minZ, max: ARENA.maxZ, noNaN: true }),
    }),
    { minLength: 3, maxLength: 3 },
  ),
  mode: fc.constantFrom(...MODES),
  who: fc.constantFrom(...WHOS),
  dancerMoves: fc.array(
    fc.option(
      fc.record({
        x: fc.double({ min: DANCER_LIMIT.minX, max: DANCER_LIMIT.maxX, noNaN: true }),
        z: fc.double({ min: DANCER_LIMIT.minZ, max: DANCER_LIMIT.maxZ, noNaN: true }),
      }),
      { nil: undefined },
    ),
    { minLength: 4, maxLength: 4 },
  ),
});

type Scenario = typeof scenario extends fc.Arbitrary<infer T> ? T : never;

function run(s: Scenario, mode: DancerMode, who: DancerWho) {
  const { aspect, pitch } = s;
  const centres = s.useSlots
    ? layoutSlots(s.n, aspect).map((q) => ({ x: q.x, z: q.z }))
    : s.moves.slice(0, s.n);
  const box: Box = {
    min: [
      Math.min(...centres.map((c) => c.x)) - HALF_DIAG,
      0,
      Math.min(...centres.map((c) => c.z)) - HALF_DIAG,
    ],
    max: [
      Math.max(...centres.map((c) => c.x)) + HALF_DIAG,
      TALLEST,
      Math.max(...centres.map((c) => c.z)) + HALF_DIAG,
    ],
  };
  const gap = dancerGapForAspect(aspect);
  // Instruments-only frame gives the placement width at the first row, as scene.ts dancerArea does.
  const inst = fitCameraToBox(box, aspect, CAMERA_FOV_DEG, pitch);
  const [, , depth] = projectToNdc(inst, aspect, CAMERA_FOV_DEG, [0, 0, box.min[2] - gap], pitch);
  const halfWidth = frustumHalfWidthAt(inst, aspect, CAMERA_FOV_DEG, Math.max(0.01, depth));
  const slots = placeDancers({ mode, who }, { halfWidth, frontZ: box.min[2] }, gap);
  const homes: V3[] = slots.map((d, i) => {
    const m = s.dancerMoves[i];
    return m ? [m.x, 0, m.z] : [d.x, 0, d.z];
  });
  const corners: V3[] = [];
  for (let i = 0; i < 8; i++) {
    corners.push([i & 1 ? box.max[0] : box.min[0], i & 2 ? box.max[1] : box.min[1], i & 4 ? box.max[2] : box.min[2]]);
  }
  const points = [...corners, ...dancerExtentPoints(homes)];
  const frame = fitCameraToPoints(points, aspect, CAMERA_FOV_DEG, pitch);
  return { points, frame };
}

describe('Property 64: Full-scene fit keeps instruments and dancers in frame', () => {
  it('every instrument corner and dancer extent point projects inside NDC +-1 with depth > 0', () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const { points, frame } = run(s, s.mode, s.who);
        for (const p of points) {
          const [x, y, d] = projectToNdc(frame, s.aspect, CAMERA_FOV_DEG, p, s.pitch);
          if (!(d > 0) || Math.abs(x) > 1 + 1e-9 || Math.abs(y) > 1 + 1e-9) return false;
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });

  it('holds for every mode/who combination with three instruments at the default pitch', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0.4, max: 3.0, noNaN: true }),
        fc.constantFrom(...MODES),
        fc.constantFrom(...WHOS),
        (aspect, mode, who) => {
          const s = {
            aspect,
            pitch: CAMERA_PITCH_DEG,
            n: 3,
            useSlots: true,
            moves: [],
            mode,
            who,
            dancerMoves: [undefined, undefined, undefined, undefined],
          } as unknown as Scenario;
          const { points, frame } = run(s, mode, who);
          return points.every((p) => {
            const [x, y, d] = projectToNdc(frame, aspect, CAMERA_FOV_DEG, p);
            return d > 0 && Math.abs(x) <= 1 + 1e-9 && Math.abs(y) <= 1 + 1e-9;
          });
        },
      ),
      { numRuns: 100 },
    );
    expect(true).toBe(true);
  });
});
