import fc from 'fast-check';
import type { Layer } from './looper';
export const bpmArb = fc.integer({ min: 60, max: 180 });
export const barsArb = fc.constantFrom(1, 2, 4);
export const layerArb = (loopMs: number): fc.Arbitrary<Layer> =>
  fc.record({
    id: fc.nat({ max: 50 }),
    muted: fc.boolean(),
    events: fc
      .array(
        fc.record({ t: fc.integer({ min: 0, max: Math.floor(loopMs) - 1 }), targetId: fc.constantFrom('a', 'b'), type: fc.constantFrom('down' as const, 'up' as const) }),
        { maxLength: 12 },
      )
      .map((e) => e.sort((x, y) => x.t - y.t)),
  });
