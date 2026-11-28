import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { orbitClamp, ZOOM_MIN, ZOOM_MAX, YAW_MAX, PITCH_MIN, PITCH_MAX } from './arrange';
import { dialEffect, DIAL_ACTIONS, ZOOM_STEP_FACTOR } from './dial';

const view = fc.record({
  yaw: fc.double({ min: -200, max: 200, noNaN: true }),
  pitch: fc.double({ min: -100, max: 150, noNaN: true }),
  zoom: fc.double({ min: 0.1, max: 3, noNaN: true }),
});
const zoomOrOrbit = DIAL_ACTIONS.filter((a) => a.startsWith('zoom') || a.startsWith('orbit'));

describe('Feature: arrange-dial-notation-i18n, Property 6: Zoom and orbit dial actions stay within their clamped ranges', () => {
  it('result of orbitClamp is within the ranges', () => {
    // **Validates: Requirements 1.6, 1.7**
    fc.assert(
      fc.property(view, fc.constantFrom(...zoomOrOrbit), (v, action) => {
        const e = dialEffect(action);
        const next = orbitClamp({
          yaw: v.yaw + (e.orbit?.dYaw ?? 0),
          pitch: v.pitch + (e.orbit?.dPitch ?? 0),
          zoom: e.zoom ? v.zoom * Math.pow(ZOOM_STEP_FACTOR, e.zoom.dir) : v.zoom,
        });
        expect(next.zoom).toBeGreaterThanOrEqual(ZOOM_MIN);
        expect(next.zoom).toBeLessThanOrEqual(ZOOM_MAX);
        expect(next.yaw).toBeGreaterThanOrEqual(-YAW_MAX);
        expect(next.yaw).toBeLessThanOrEqual(YAW_MAX);
        expect(next.pitch).toBeGreaterThanOrEqual(PITCH_MIN);
        expect(next.pitch).toBeLessThanOrEqual(PITCH_MAX);
      }),
      { numRuns: 100 },
    );
  });
});
