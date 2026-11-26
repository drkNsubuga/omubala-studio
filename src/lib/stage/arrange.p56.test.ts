import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { PICKER_IDS } from '../picker';
import { ARENA, DEFAULT_LAYOUT, footprintHalf, parseLayout } from './arrange';

// Feature: omuziki-studio, Property 56: parseLayout falls back to defaults per field and never throws
describe('Property 56', () => {
  it('never throws, keeps only picker ids, clamps positions and camera', () => {
    // **Validates: Requirements 22.14**
    const junk = fc.oneof(
      fc.jsonValue(),
      fc.record(
        {
          items: fc.dictionary(
            fc.oneof(fc.constantFrom(...PICKER_IDS), fc.string({ maxLength: 6 })),
            fc.oneof(
              fc.jsonValue(),
              fc.record(
                {
                  x: fc.oneof(fc.double({ min: -100, max: 100 }), fc.string()),
                  z: fc.oneof(fc.double({ min: -100, max: 100 }), fc.constant(null)),
                  rotY: fc.oneof(fc.double({ min: -1000, max: 1000 }), fc.string()),
                },
                { requiredKeys: [] },
              ),
            ),
          ),
          camera: fc.oneof(
            fc.jsonValue(),
            fc.record(
              {
                yaw: fc.oneof(fc.double({ min: -500, max: 500 }), fc.string()),
                pitch: fc.oneof(fc.double({ min: -500, max: 500 }), fc.constant(null)),
                zoom: fc.oneof(fc.double({ min: -5, max: 5 }), fc.string()),
              },
              { requiredKeys: [] },
            ),
          ),
        },
        { requiredKeys: [] },
      ),
    );
    fc.assert(
      fc.property(junk, (raw) => {
        const l = parseLayout(raw);
        for (const k of Object.keys(l.items)) expect(PICKER_IDS).toContain(k);
        for (const p of Object.values(l.items)) {
          const { hx, hz } = footprintHalf(p.rotY);
          expect(p.x - hx).toBeGreaterThanOrEqual(ARENA.minX - 1e-9);
          expect(p.x + hx).toBeLessThanOrEqual(ARENA.maxX + 1e-9);
          expect(p.z - hz).toBeGreaterThanOrEqual(ARENA.minZ - 1e-9);
          expect(p.z + hz).toBeLessThanOrEqual(ARENA.maxZ + 1e-9);
        }
        expect(l.camera.yaw).toBeGreaterThanOrEqual(-60);
        expect(l.camera.yaw).toBeLessThanOrEqual(60);
        expect(l.camera.pitch).toBeGreaterThanOrEqual(12);
        expect(l.camera.pitch).toBeLessThanOrEqual(60);
        expect(l.camera.zoom).toBeGreaterThanOrEqual(0.6);
        expect(l.camera.zoom).toBeLessThanOrEqual(1.6);
      }),
      { numRuns: 100 },
    );
  });

  it('uses the default per invalid field and keeps valid fields', () => {
    // **Validates: Requirements 22.14**
    const l = parseLayout({ items: { drums: { x: 0.5, z: 0.2, rotY: 30 }, flute: { x: 'a', z: 0, rotY: 0 } }, camera: { yaw: 10, pitch: 'x' } });
    expect(l.items).toEqual({ drums: { x: 0.5, z: 0.2, rotY: 30 } });
    expect(l.camera).toEqual({ yaw: 10, pitch: DEFAULT_LAYOUT.camera.pitch, zoom: 1 });
    expect(parseLayout(null)).toEqual(DEFAULT_LAYOUT);
    expect(parseLayout([1, 2])).toEqual(DEFAULT_LAYOUT);
  });
});
