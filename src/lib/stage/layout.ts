// Pure slot layout for 1..3 active instruments (Requirements 12.3, 12.6, 17.1).

export interface Slot {
  x: number;
  z: number;
  scale: number;
  /** Footprint width already multiplied by `scale`. */
  footprintWidth: number;
}

/** Instrument footprint width in scene units. TODO(cultural-review): proportions TBC. */
export const BASE_FOOTPRINT = 1.2;
/** Clear gap between neighbouring footprints. */
export const SLOT_GAP = 0.15;

const Z_THREE = [0.25, 0, 0.25];

export function layoutSlots(count: number): Slot[] {
  const n = Number.isFinite(count) ? Math.min(3, Math.max(1, Math.round(count))) : 1;
  const pitch = BASE_FOOTPRINT + SLOT_GAP;
  return Array.from({ length: n }, (_, i) => ({
    x: (i - (n - 1) / 2) * pitch,
    z: n === 3 ? Z_THREE[i] : 0,
    scale: 1,
    footprintWidth: BASE_FOOTPRINT,
  }));
}
