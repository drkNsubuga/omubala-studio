// Quality profile for the 3D Stage, chosen once from the device and then stepped down if frames are slow.
// Pure: no three.js, no DOM. One profile drives pixel ratio, shadows, dancer detail and cloth update rate,
// so the cost is spent only where the device can afford it. Tier rules live in view-mode.ts and tech.md.
import type { Tier } from '../view-mode';

export type QualityLevel = 'low' | 'mid' | 'high';
export const LEVELS: readonly QualityLevel[] = ['low', 'mid', 'high'];

export interface QualityInput {
  tier: Tier;
  /** window.devicePixelRatio. */
  dpr: number;
  /** Battery saver on, or the browser asks for less data (Save-Data). */
  saver: boolean;
  /** The Stage measured slow frames (average over 24 ms). */
  slow: boolean;
}
export interface Quality {
  level: QualityLevel;
  /** Highest device pixel ratio the renderer may use; pixelRatioFor also limits the total pixel count. */
  maxPixelRatio: number;
  /** Total drawn pixels allowed (width x height x ratio squared). */
  pixelBudget: number;
  shadows: boolean;
  shadowMapSize: number;
  /** Most dancers shown, lead pair first. */
  maxDancers: number;
  /** Skirt circle segments and ring density. */
  foldSegments: number;
  foldRings: number;
  /** Share of raffia strands and pelt hair tufts kept. */
  strandScale: number;
  hairScale: number;
  /** Cloth vertices and normals are rewritten every Nth frame. */
  clothEvery: number;
  /** Share of the spark particles per hit. */
  sparkScale: number;
}

const PROFILES: Record<QualityLevel, Omit<Quality, 'level'>> = {
  high: { maxPixelRatio: 2, pixelBudget: 2_600_000, shadows: true, shadowMapSize: 512, maxDancers: 4, foldSegments: 36, foldRings: 1, strandScale: 1, hairScale: 1, clothEvery: 1, sparkScale: 1 },
  mid: { maxPixelRatio: 1.5, pixelBudget: 1_100_000, shadows: true, shadowMapSize: 256, maxDancers: 2, foldSegments: 24, foldRings: 0.75, strandScale: 0.6, hairScale: 0.6, clothEvery: 2, sparkScale: 0.7 },
  low: { maxPixelRatio: 1, pixelBudget: 600_000, shadows: false, shadowMapSize: 256, maxDancers: 2, foldSegments: 16, foldRings: 0.55, strandScale: 0.35, hairScale: 0.3, clothEvery: 3, sparkScale: 0.5 },
};

/** Level for the tier, one step lower when saving power or when frames are slow, never below low. */
export function levelFor(i: QualityInput): QualityLevel {
  let n = i.tier === 'high' ? 2 : i.tier === 'mid' ? 1 : 0;
  if (i.saver) n -= 1;
  if (i.slow) n -= 1;
  return LEVELS[Math.max(0, n)];
}

export function qualityFor(i: QualityInput): Quality {
  const level = levelFor(i);
  const p = PROFILES[level];
  const dpr = Number.isFinite(i.dpr) && i.dpr > 0 ? i.dpr : 1;
  return { level, ...p, maxPixelRatio: Math.min(p.maxPixelRatio, Math.max(1, dpr)) };
}

/** Pixel ratio for a canvas of the given CSS size: the profile's ceiling, then reduced to fit the pixel budget, never below 0.75. */
export function pixelRatioFor(q: Quality, cssW: number, cssH: number, dpr: number): number {
  const d = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const w = Number.isFinite(cssW) && cssW > 0 ? cssW : 1;
  const h = Number.isFinite(cssH) && cssH > 0 ? cssH : 1;
  const byBudget = Math.sqrt(q.pixelBudget / (w * h));
  return Math.max(0.75, Math.min(d, q.maxPixelRatio, byBudget));
}

/** Detail passed to the dancer and garment builders. */
export interface Detail {
  foldSegments: number;
  foldRings: number;
  strandScale: number;
  hairScale: number;
  clothEvery: number;
  maxDancers: number;
}
export const FULL_DETAIL: Detail = { foldSegments: 36, foldRings: 1, strandScale: 1, hairScale: 1, clothEvery: 1, maxDancers: 4 };
export function detailOf(q: Quality): Detail {
  return {
    foldSegments: q.foldSegments,
    foldRings: q.foldRings,
    strandScale: q.strandScale,
    hairScale: q.hairScale,
    clothEvery: q.clothEvery,
    maxDancers: q.maxDancers,
  };
}

/** Reads Save-Data and the device pixel ratio. Missing APIs give safe values. */
export function readEnvironment(): { dpr: number; saveData: boolean } {
  const nav = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: { saveData?: boolean } });
  return {
    dpr: typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1,
    saveData: nav?.connection?.saveData === true,
  };
}
