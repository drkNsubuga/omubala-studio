import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { MAX_SPARKS, SPARK_LIFE_MS, spawnSparks, stepSparks, type Spark } from './fx';

// Feature: omuziki-studio, Property 43: Spark count never exceeds the cap and every spark expires
describe('Property 43', () => {
  const op = fc.oneof(
    fc.record({
      kind: fc.constant('spawn' as const),
      count: fc.integer({ min: 0, max: 200 }),
      seed: fc.integer({ min: 0, max: 2 ** 31 }),
    }),
    fc.record({ kind: fc.constant('step' as const), dt: fc.double({ min: 0, max: 2000, noNaN: true }) }),
  );

  it('never exceeds the cap and never keeps a spark at or past its life', () => {
    // **Validates: Requirements 17.9**
    fc.assert(
      fc.property(fc.array(op, { maxLength: 40 }), (ops) => {
        let live: Spark[] = [];
        for (const o of ops) {
          live = o.kind === 'spawn' ? spawnSparks(live, [0, 1, 0], o.count, o.seed, false) : stepSparks(live, o.dt);
          expect(live.length).toBeLessThanOrEqual(MAX_SPARKS);
          if (o.kind === 'step') for (const s of live) expect(s.ageMs).toBeLessThan(SPARK_LIFE_MS);
        }
        live = stepSparks(live, SPARK_LIFE_MS);
        expect(live).toHaveLength(0);
      }),
      { numRuns: 100 },
    );
  });
});
