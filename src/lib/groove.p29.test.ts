import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { analyzeGroove, GROOVE_WINDOW_MS, type Hit } from './groove';

const hit = fc.record({
  t: fc.integer({ min: 0, max: 20000 }),
  instrumentId: fc.constantFrom('drum-low', 'drum-mid', 'drum-high', 'drum-engalabi', 'flute', 'adungu'),
});

describe('Feature: omuziki-studio, Property 29: Groove window excludes hits older than 4 seconds', () => {
  /** **Validates: Requirements 13.1** */
  it('hits outside (now-4000, now] never change the result; energy is in [0,1]', () => {
    fc.assert(
      fc.property(
        fc.array(hit, { maxLength: 60 }),
        fc.integer({ min: 0, max: 20000 }),
        fc.integer({ min: 0, max: 20000 }),
        fc.constantFrom('drum-low', 'flute'),
        fc.boolean(),
        (hits: Hit[], now, offset, instrumentId, older) => {
          const base = analyzeGroove(hits, now);
          expect(base.energy).toBeGreaterThanOrEqual(0);
          expect(base.energy).toBeLessThanOrEqual(1);
          const t = older ? now - GROOVE_WINDOW_MS - offset : now + 1 + offset;
          const extra: Hit = { t, instrumentId };
          expect(analyzeGroove([...hits, extra], now)).toEqual(base);
        },
      ),
      { numRuns: 100 },
    );
  });
});
