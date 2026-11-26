import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { PICKER_IDS } from '../picker';
import { clampToPlatform, parseLayout, serialiseLayout, type Layout, type Placement } from './arrange';

const nz = (v: number) => (v === 0 ? 0 : v);
const placement: fc.Arbitrary<Placement> = fc
  .record({
    x: fc.double({ min: -2.4, max: 2.4, noNaN: true }),
    z: fc.double({ min: -1.2, max: 1.2, noNaN: true }),
    rotY: fc.double({ min: -180, max: 180, noNaN: true }).filter((r) => r !== -180),
  })
  .map((p) => {
    const c = clampToPlatform({ x: nz(p.x), z: nz(p.z), rotY: nz(p.rotY) });
    return { x: nz(c.x), z: nz(c.z), rotY: p.rotY === 0 ? 0 : p.rotY };
  });

const layout: fc.Arbitrary<Layout> = fc.record({
  items: fc
    .array(fc.tuple(fc.constantFrom(...PICKER_IDS), placement), { maxLength: 6 })
    .map((pairs) => Object.fromEntries(pairs) as Layout['items']),
  camera: fc.record({
    yaw: fc.double({ min: -60, max: 60, noNaN: true }).map(nz),
    pitch: fc.double({ min: 12, max: 60, noNaN: true }),
    zoom: fc.double({ min: 0.6, max: 1.6, noNaN: true }),
  }),
});

// Feature: omuziki-studio, Property 55: Layout round trip
describe('Property 55', () => {
  it('parseLayout(JSON.parse(serialiseLayout(l))) equals l', () => {
    // **Validates: Requirements 22.13, 22.15**
    fc.assert(
      fc.property(layout, (l) => {
        expect(parseLayout(JSON.parse(serialiseLayout(l)))).toEqual(l);
      }),
      { numRuns: 100 },
    );
  });
});
