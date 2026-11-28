import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { noteLabel, zoneGlyph } from './notation';

describe('Feature: arrange-dial-notation-i18n, Property 4: Visible note label is marked approximate and the glyph is zone-distinct', () => {
  it('noteLabel starts with the approximate prefix', () => {
    // **Validates: Requirements 6.3, 6.5**
    fc.assert(
      fc.property(fc.double({ min: 1e-3, max: 1e5, noNaN: true }), (f) => {
        const l = noteLabel(f);
        expect(l).not.toBeNull();
        expect((l as string).startsWith('≈')).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  it('centre and edge glyphs are non-null and distinct', () => {
    // **Validates: Requirements 6.5**
    const c = zoneGlyph('centre');
    const e = zoneGlyph('edge');
    expect(c).not.toBeNull();
    expect(e).not.toBeNull();
    expect(c).not.toBe(e);
  });
});
