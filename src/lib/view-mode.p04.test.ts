import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { chooseViewMode, classifyTier } from './view-mode';

// Feature: omuziki-studio, Property 4: Device tier determines view mode
describe('Property 4: device tier determines view mode', () => {
  const deviceInfo = fc.record({
    cores: fc.integer({ min: 1, max: 32 }),
    hasWebGL2: fc.boolean(),
    deviceMemoryGb: fc.option(fc.constantFrom(0.25, 0.5, 1, 2, 4, 8), { nil: undefined }),
  });

  it('returns fallback iff tier is low or WebGL2 is missing, else stage3d', () => {
    // **Validates: Requirements 1.6**
    fc.assert(
      fc.property(deviceInfo, (info) => {
        const tier = classifyTier(info);
        const mode = chooseViewMode(tier, info.hasWebGL2);
        if (tier === 'low' || !info.hasWebGL2) expect(mode).toBe('fallback');
        else expect(mode).toBe('stage3d');
      }),
      { numRuns: 100 },
    );
  });
});
