import type { ZoneKind } from '../instruments';

// TODO(cultural-review): note names are equal-tempered reference names only (A4 = 440 Hz),
// not verified traditional tunings. Glyphs below are TBC.

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/** Nearest equal-tempered note name with octave (C4 convention, sharp spelling). */
export function noteName(freqHz: number | undefined): string | null {
  if (typeof freqHz !== 'number' || !Number.isFinite(freqHz) || freqHz <= 0) return null;
  const midi = Math.round(12 * Math.log2(freqHz / 440)) + 69;
  if (!Number.isFinite(midi)) return null;
  const pc = ((midi % 12) + 12) % 12;
  return `${SHARP_NAMES[pc]}${Math.floor(midi / 12) - 1}`;
}

/** Visible label with the approximate marker. */
export function noteLabel(freqHz: number | undefined): string | null {
  const n = noteName(freqHz);
  return n === null ? null : `≈${n}`;
}

/** i18n key for the accessible "approximate, unverified" description. */
export const NOTE_TBC_DESCRIPTION = 'note.tbc';

// TODO(cultural-review): glyph choices are TBC.
export function zoneGlyph(zone: ZoneKind): string | null {
  if (zone === 'centre') return '●';
  if (zone === 'edge') return '○';
  return null;
}

// TODO(cultural-review): glyph choice is TBC.
export const SHAKER_GLYPH = '≋';

/** Range label such as "C4–E4"; single name when ends are equal or one is null. */
export function noteRangeLabel(
  lowFreqHz: number | undefined,
  highFreqHz: number | undefined,
): string | null {
  const lo = noteName(lowFreqHz);
  const hi = noteName(highFreqHz);
  if (lo === null) return hi;
  if (hi === null || lo === hi) return lo;
  return `${lo}–${hi}`;
}
