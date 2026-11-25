import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { pickShareAction } from './recorder';

// Feature: omuziki-studio, Property 15: Share action decision is total and matches capability
describe('Property 15: share action matches capability', () => {
  it('returns share when file sharing is supported, download otherwise', () => {
    // **Validates: Requirements 5.3, 5.4**
    fc.assert(
      fc.property(fc.boolean(), (supports) => {
        expect(pickShareAction(supports)).toBe(supports ? 'share' : 'download');
      }),
      { numRuns: 100 },
    );
  });
});
