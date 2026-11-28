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

/** How notes are shown on the instruments. */
export type NotationMode = 'off' | 'letters' | 'solfege' | 'both' | 'numbers' | 'sargam';
export const NOTATION_MODES: readonly NotationMode[] = ['off', 'letters', 'solfege', 'both', 'numbers', 'sargam'];
// Fixed-do solfège (Do = C). Western teaching aid only, not a claim about traditional names.
const SOLFEGE = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Ti'] as const;
/** Letter name with the proper sharp sign, e.g. "F♯4". */
export function noteLetter(freqHz: number | undefined): string | null {
  const n = noteName(freqHz);
  return n === null ? null : n.replace('#', '♯');
}
/** Solfège syllable (no octave), e.g. "Sol♯". */
export function noteSolfege(freqHz: number | undefined): string | null {
  if (typeof freqHz !== 'number' || !Number.isFinite(freqHz) || freqHz <= 0) return null;
  const midi = Math.round(12 * Math.log2(freqHz / 440)) + 69;
  return Number.isFinite(midi) ? SOLFEGE[((midi % 12) + 12) % 12] : null;
}
// Numbered notation (1 = C) and sargam (Sa = C). Teaching aids only; sharps use the same ♯ sign.
const NUMBERS = ['1', '1♯', '2', '2♯', '3', '4', '4♯', '5', '5♯', '6', '6♯', '7'] as const;
const SARGAM = ['Sa', 'Sa♯', 'Re', 'Re♯', 'Ga', 'Ma', 'Ma♯', 'Pa', 'Pa♯', 'Dha', 'Dha♯', 'Ni'] as const;
function pitchClass(freqHz: number | undefined): number | null {
  if (typeof freqHz !== 'number' || !Number.isFinite(freqHz) || freqHz <= 0) return null;
  const midi = Math.round(12 * Math.log2(freqHz / 440)) + 69;
  return Number.isFinite(midi) ? ((midi % 12) + 12) % 12 : null;
}
/** Scale-degree number, e.g. "5". */
export function noteNumber(freqHz: number | undefined): string | null {
  const pc = pitchClass(freqHz);
  return pc === null ? null : NUMBERS[pc];
}
/** Sargam syllable, e.g. "Pa". */
export function noteSargam(freqHz: number | undefined): string | null {
  const pc = pitchClass(freqHz);
  return pc === null ? null : SARGAM[pc];
}
/** Visible label for a mode: "C4", "Do", or "C4 Do". null when off or no pitch. */
export function noteLabel(freqHz: number | undefined, mode: NotationMode = 'letters'): string | null {
  if (mode === 'off') return null;
  if (mode === 'numbers') return noteNumber(freqHz);
  if (mode === 'sargam') return noteSargam(freqHz);
  const l = noteLetter(freqHz);
  if (l === null) return null;
  const s = noteSolfege(freqHz) as string;
  return mode === 'solfege' ? s : mode === 'both' ? `${l} ${s}` : l;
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
  mode: NotationMode = 'letters',
): string | null {
  const pick = (f: number | undefined) =>
    mode === 'solfege' ? noteSolfege(f) : mode === 'numbers' ? noteNumber(f) : mode === 'sargam' ? noteSargam(f) : noteLetter(f);
  const lo = pick(lowFreqHz);
  const hi = pick(highFreqHz);
  if (lo === null) return hi;
  if (hi === null || lo === hi) return lo;
  return `${lo}–${hi}`;
}
