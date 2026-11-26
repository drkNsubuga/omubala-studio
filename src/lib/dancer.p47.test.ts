// Feature: omuziki-studio, Property 47: Silhouette shapes cover every joint with a positive width
// **Validates: Requirements 15.15**
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { silhouetteShapes, type Pose } from './dancer';

const angle = fc.double({ min: -Math.PI, max: Math.PI, noNaN: true });
const poseArb: fc.Arbitrary<Pose> = fc.record({
  torsoLean: angle,
  headTilt: angle,
  lShoulder: angle,
  lElbow: angle,
  rShoulder: angle,
  rElbow: angle,
  lHip: angle,
  lKnee: angle,
  rHip: angle,
  rKnee: angle,
  bounce: fc.double({ min: -0.1, max: 0.1, noNaN: true }),
});

describe('Property 47: Silhouette shapes cover every joint with a positive width', () => {
  it('returns one shape per body segment, each with width > 0', () => {
    fc.assert(
      fc.property(poseArb, fc.integer({ min: 1, max: 4000 }), fc.integer({ min: 1, max: 4000 }), (pose, w, h) => {
        const shapes = silhouetteShapes(pose, w, h);
        const parts = shapes.map((s) => s.part).sort();
        expect(parts).toEqual(
          ['head', 'hip', 'lForearm', 'lShin', 'lThigh', 'lUpperArm', 'rForearm', 'rShin', 'rThigh', 'rUpperArm', 'torso'].sort(),
        );
        for (const s of shapes) {
          expect(s.width).toBeGreaterThan(0);
          for (const n of [s.x1, s.y1, s.x2, s.y2]) expect(Number.isFinite(n)).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('head is zero-length and limbs taper from upper to lower', () => {
    const shapes = silhouetteShapes({ ...({} as Pose), torsoLean: 0, headTilt: 0, lShoulder: 0, lElbow: 0, rShoulder: 0, rElbow: 0, lHip: 0, lKnee: 0, rHip: 0, rKnee: 0, bounce: 0 }, 400, 600);
    const by = Object.fromEntries(shapes.map((s) => [s.part, s]));
    expect(by.head.x1).toBe(by.head.x2);
    expect(by.head.y1).toBe(by.head.y2);
    expect(by.lUpperArm.width).toBeGreaterThan(by.lForearm.width);
    expect(by.rThigh.width).toBeGreaterThan(by.rShin.width);
  });
});
