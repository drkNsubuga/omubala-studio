import { ZOOM_MAX, ZOOM_MIN } from './arrange';

/** Minimum touch target size in CSS pixels. */
export const MIN_TOUCH_PX = 44;

export interface HitRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Small_Screen: viewport width 320..700 px inclusive. Non-finite width is not small. */
export function isSmallScreen(width: number): boolean {
  return Number.isFinite(width) && width >= 320 && width <= 700;
}

const clampZoom = (z: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/**
 * Zoom needed so a target currently `minTargetPx` wide reaches MIN_TOUCH_PX.
 *
 * Direction: in `orbitPosition` (arrange.ts) the camera distance is
 * `frame.distance * view.zoom`, so a LARGER zoom puts the camera FARTHER away and
 * targets look smaller. Making targets bigger therefore DIVIDES zoom:
 * required = currentZoom * minTargetPx / MIN_TOUCH_PX.
 * The result is clamped to ZOOM_MIN..ZOOM_MAX; `reachable` is true only when the
 * unclamped requirement is inside that range. Never throws.
 */
export function zoomToReach(
  minTargetPx: number,
  currentZoom: number,
): { zoom: number; reachable: boolean } {
  const current = Number.isFinite(currentZoom) ? clampZoom(currentZoom) : 1;
  if (!Number.isFinite(minTargetPx) || minTargetPx <= 0) {
    return { zoom: current, reachable: false };
  }
  if (minTargetPx >= MIN_TOUCH_PX) return { zoom: current, reachable: true };
  const required = current * (minTargetPx / MIN_TOUCH_PX);
  const zoom = clampZoom(required);
  return { zoom, reachable: required >= ZOOM_MIN - 1e-9 };
}

/** True when any two rects overlap with positive area (touching edges do not overlap). */
export function hitAreasOverlap(rects: readonly HitRect[]): boolean {
  if (!Array.isArray(rects)) return false;
  for (let i = 0; i < rects.length; i++) {
    const a = rects[i];
    if (!a) continue;
    for (let j = i + 1; j < rects.length; j++) {
      const b = rects[j];
      if (!b) continue;
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) return true;
    }
  }
  return false;
}
