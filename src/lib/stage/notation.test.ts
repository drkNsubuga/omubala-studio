import { describe, expect, it } from 'vitest';
import {
  NOTE_TBC_DESCRIPTION,
  SHAKER_GLYPH,
  noteLabel,
  noteName,
  noteRangeLabel,
  zoneGlyph,
} from './notation';

describe('notation', () => {
  it('names reference pitches', () => {
    expect(noteName(440)).toBe('A4');
    expect(noteName(261.63)).toBe('C4');
    expect(noteName(370)).toBe('F#4');
  });

  it('returns null for invalid frequencies', () => {
    for (const f of [NaN, 0, -5, Infinity, undefined]) {
      expect(noteName(f)).toBeNull();
      expect(noteLabel(f)).toBeNull();
    }
  });

  it('prefixes the label with ≈', () => {
    expect(noteLabel(440)).toBe('≈A4');
    expect(NOTE_TBC_DESCRIPTION).toBe('note.tbc');
  });

  it('has distinct drum zone glyphs and a shaker glyph', () => {
    expect(zoneGlyph('centre')).toBeTruthy();
    expect(zoneGlyph('edge')).toBeTruthy();
    expect(zoneGlyph('centre')).not.toBe(zoneGlyph('edge'));
    expect(zoneGlyph('shaker')).toBeNull();
    expect(SHAKER_GLYPH.length).toBeGreaterThan(0);
  });

  it('formats ranges', () => {
    expect(noteRangeLabel(261.63, 329.63)).toBe('C4–E4');
    expect(noteRangeLabel(440, 440)).toBe('A4');
    expect(noteRangeLabel(440, undefined)).toBe('A4');
  });
});
