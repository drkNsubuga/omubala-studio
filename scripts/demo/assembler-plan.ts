import type { Scene } from './story-schema';

/** Minimum end-card display time in the Master_Video (Requirement 11.4). */
export const END_CARD_MIN_MS_MASTER = 3000;
/** Minimum end-card display time in the Vertical_Cutdown (Requirement 11.4). */
export const END_CARD_MIN_MS_VERTICAL = 2000;

export const VERTICAL_OUT_WIDTH = 1080;
export const VERTICAL_OUT_HEIGHT = 1920;

/** Eligible Scenes in their original relative order (10.1, 10.4). */
export function selectVerticalScenes(scenes: readonly Scene[]): Scene[] {
  return scenes.filter((s) => s.verticalEligible);
}

export interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ReframeRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Uniform factor applied to both axes to reach 1080x1920. */
  scale: number;
  outWidth: 1080;
  outHeight: 1920;
}

/**
 * Largest 9:16 rectangle inside the source (and inside the crop region when given),
 * centred on the crop region (or the source), clamped to the source bounds.
 * One uniform scale maps it to 1080x1920, so nothing is stretched (10.5).
 */
export function computeReframeRect(srcW: number, srcH: number, cropRegion?: CropRegion): ReframeRect {
  if (!(srcW > 0) || !(srcH > 0) || !Number.isFinite(srcW) || !Number.isFinite(srcH)) {
    throw new RangeError('Source dimensions must be positive and finite');
  }
  // Intersect the crop region with the source; fall back to the full source if empty.
  let region: CropRegion = { x: 0, y: 0, width: srcW, height: srcH };
  if (cropRegion) {
    const x0 = Math.max(0, cropRegion.x);
    const y0 = Math.max(0, cropRegion.y);
    const x1 = Math.min(srcW, cropRegion.x + cropRegion.width);
    const y1 = Math.min(srcH, cropRegion.y + cropRegion.height);
    if (x1 > x0 && y1 > y0) region = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }
  const height = Math.min(region.height, (region.width * 16) / 9);
  const width = (height * 9) / 16;
  const cx = region.x + region.width / 2;
  const cy = region.y + region.height / 2;
  const x = Math.min(Math.max(cx - width / 2, 0), srcW - width);
  const y = Math.min(Math.max(cy - height / 2, 0), srcH - height);
  return {
    x,
    y,
    width,
    height,
    scale: VERTICAL_OUT_HEIGHT / height,
    outWidth: VERTICAL_OUT_WIDTH,
    outHeight: VERTICAL_OUT_HEIGHT,
  };
}

/** Fails when the repo or live URL is empty or whitespace-only (11.2, 11.3). */
export function validateEndCardConfig(urls: {
  repo: string;
  live: string;
}): { ok: true } | { ok: false; missing: ('repo' | 'live')[] } {
  const missing: ('repo' | 'live')[] = [];
  if (typeof urls.repo !== 'string' || urls.repo.trim() === '') missing.push('repo');
  if (typeof urls.live !== 'string' || urls.live.trim() === '') missing.push('live');
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

/** Generated files whose names appear in the README's list, in generated order (15.6). */
export function filterCopyList(generated: readonly string[], readmeNames: readonly string[]): string[] {
  const allowed = new Set(readmeNames);
  return generated.filter((name) => allowed.has(name));
}
