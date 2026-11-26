import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { DEFAULT_VIEW, orbitClamp, orbitPosition } from './arrange';
import { fitCameraToBox } from './frame';

const anyNum = fc.oneof(
  fc.double({ min: -1000, max: 1000, noNaN: true }),
  fc.constantFrom(NaN, Infinity, -Infinity),
);
const view = fc.record({ yaw: anyNum, pitch: anyNum, zoom: anyNum });
const inRange = fc.record({
  yaw: fc.double({ min: -60, max: 60, noNaN: true }).map((v) => (v === 0 ? 0 : v)),
  pitch: fc.double({ min: 12, max: 60, noNaN: true }),
  zoom: fc.double({ min: 0.6, max: 1.6, noNaN: true }),
});

// Feature: omuziki-studio, Property 54: orbitClamp bounds the view and orbitPosition respects the zoom
describe('Property 54', () => {
  it('bounds every field, defaults non-finite ones, is idempotent', () => {
    // **Validates: Requirements 22.5, 17.1**
    fc.assert(
      fc.property(view, (v) => {
        const c = orbitClamp(v);
        expect(c.yaw).toBeGreaterThanOrEqual(-60);
        expect(c.yaw).toBeLessThanOrEqual(60);
        expect(c.pitch).toBeGreaterThanOrEqual(12);
        expect(c.pitch).toBeLessThanOrEqual(60);
        expect(c.zoom).toBeGreaterThanOrEqual(0.6);
        expect(c.zoom).toBeLessThanOrEqual(1.6);
        for (const k of ['yaw', 'pitch', 'zoom'] as const) {
          if (!Number.isFinite(v[k])) expect(c[k]).toBe(DEFAULT_VIEW[k]);
        }
        expect(orbitClamp(c)).toEqual(c);
      }),
      { numRuns: 100 },
    );
    fc.assert(
      fc.property(inRange, (v) => {
        expect(orbitClamp(v)).toEqual(v);
      }),
      { numRuns: 100 },
    );
  });

  it('keeps distance = frame.distance * zoom and reproduces the default position', () => {
    // **Validates: Requirements 22.5, 17.1**
    fc.assert(
      fc.property(
        fc.double({ min: 0.4, max: 2.4, noNaN: true }),
        fc.double({ min: 0.8, max: 1.6, noNaN: true }),
        inRange,
        (aspect, h, v) => {
          const frame = fitCameraToBox({ min: [-1.5, 0, -0.3], max: [1.5, h, 0.3] }, aspect);
          const p = orbitPosition(frame, v);
          const dist = Math.hypot(
            p[0] - frame.target[0],
            p[1] - frame.target[1],
            p[2] - frame.target[2],
          );
          const want = frame.distance * v.zoom;
          expect(Math.abs(dist - want) / want).toBeLessThan(1e-9);
          const d = orbitPosition(frame, DEFAULT_VIEW);
          for (let i = 0; i < 3; i++) {
            expect(Math.abs(d[i] - frame.position[i])).toBeLessThan(1e-9 * Math.max(1, Math.abs(frame.position[i])));
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
