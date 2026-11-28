// Pure slot layout for 1..3 active instruments (Requirements 12.3, 12.6, 17.1, 20.1, 20.3).

export interface Slot {
  x: number;
  z: number;
  /** Rotation about the vertical axis, degrees. Always 0 for default slots. */
  rotY: number;
  scale: number;
  /** Footprint width already multiplied by `scale`. */
  footprintWidth: number;
  /** Footprint depth already multiplied by `scale`. */
  footprintDepth: number;
}

/** Instrument footprint width in scene units. TODO(cultural-review): proportions TBC. */
export const BASE_FOOTPRINT = 1.5; // metres: the widest instrument (xylophone), 1 unit = 1 m
/** Instrument footprint depth in scene units. TODO(cultural-review): proportions TBC. */
export const BASE_DEPTH = 0.5;
/** Clear gap between neighbouring footprints. */
export const SLOT_GAP = 0.15;
/** Front-to-back distance between rows in the portrait column (BASE_DEPTH + 0.1 gap). */
export const ROW_PITCH_Z = 0.6;
/** Sideways stagger of alternate rows in the portrait column. */
export const STAGGER_X = 0.15;
/** Aspect used when a caller passes none or an invalid one: keeps the row layout. */
export const DEFAULT_ASPECT = 1.6;

/**
 * Smallest allowed ratio of an instrument's projected width to its width when shown alone.
 * Contract measured in design.md "Instrument size by aspect ratio"; tune layout constants, never these.
 */
export const SIZE_FLOOR: Record<'portrait' | 'landscape', Record<1 | 2 | 3, number>> = {
  portrait: { 1: 1, 2: 0.6, 3: 0.5 },
  landscape: { 1: 1, 2: 0.45, 3: 0.27 },
};

const Z_THREE = [0.25, 0, 0.25];

export function layoutSlots(count: number, aspect: number = DEFAULT_ASPECT): Slot[] {
  const n = Number.isFinite(count) ? Math.min(3, Math.max(1, Math.round(count))) : 1;
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : DEFAULT_ASPECT;
  const make = (x: number, z: number): Slot => ({
    x,
    z,
    rotY: 0,
    scale: 1,
    footprintWidth: BASE_FOOTPRINT,
    footprintDepth: BASE_DEPTH,
  });

  if (a >= 1) {
    const pitch = BASE_FOOTPRINT + SLOT_GAP;
    return Array.from({ length: n }, (_, i) =>
      make((i - (n - 1) / 2) * pitch, n === 3 ? Z_THREE[i] : 0),
    );
  }

  // Portrait: one column, index 0 at the front (largest z, nearest the camera).
  return Array.from({ length: n }, (_, i) =>
    make(n === 1 ? 0 : (i % 2 === 0 ? -1 : 1) * STAGGER_X, ((n - 1) / 2 - i) * ROW_PITCH_Z),
  );
}
