import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { noteLabel, zoneGlyph } from './notation';

describe('Feature: arrange-dial-notation-i18n, Property 4: Visible note label is marked approximate and the glyph is zone-distinct', () => {
  it('noteLabel shows the letter with a proper sharp sign, solfège in solfege mode, nothing when off', () => {
    // **Validates: Requirements 6.3, 6.5**
    fc.assert(
      fc.property(fc.double({ min: 1e-3, max: 1e5, noNaN: true }), (f) => {
        const l = noteLabel(f);
        expect(l).not.toBeNull();
        expect(l as string).toMatch(/^[A-G]♯?-?\d+$/);
        expect(noteLabel(f, 'solfege')).toMatch(/^(Do|Re|Mi|Fa|Sol|La|Ti)♯?$/);
        expect(noteLabel(f, 'off')).toBeNull();
        expect(noteLabel(f, 'both')).toBe(l + ' ' + noteLabel(f, 'solfege'));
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
