// Arrange_Dial pure logic: action catalogue, effects, layout, placement, ring angle.
// No three/DOM imports. Never throws.
import { MOVE_STEP, ROTATE_STEP } from './arrange';

export type DialAction =
  | 'move-left'
  | 'move-right'
  | 'move-up'
  | 'move-down'
  | 'rotate-left'
  | 'rotate-right'
  | 'zoom-in'
  | 'zoom-out'
  | 'orbit-left'
  | 'orbit-right'
  | 'orbit-up'
  | 'orbit-down'
  | 'select-next'
  | 'select-previous'
  | 'reset-layout'
  | 'done';

export const DIAL_ACTIONS: readonly DialAction[] = [
  'move-left',
  'move-right',
  'move-up',
  'move-down',
  'rotate-left',
  'rotate-right',
  'zoom-in',
  'zoom-out',
  'orbit-left',
  'orbit-right',
  'orbit-up',
  'orbit-down',
  'select-next',
  'select-previous',
  'reset-layout',
  'done',
];

export interface DialEffect {
  move?: { dx: number; dz: number };
  rotate?: { deg: number };
  zoom?: { dir: 1 | -1 };
  orbit?: { dYaw: number; dPitch: number };
  cycle?: { dir: 1 | -1 };
  reset?: true;
  done?: true;
}

/** Multiplicative zoom per dial step: one mouse-wheel tick (deltaY 100) in scene.ts onWheel. */
export const ZOOM_STEP_FACTOR = Math.exp(100 * 0.001);
/** Degrees of camera orbit per dial step. */
export const ORBIT_STEP = 5;

/** Mirrors arrangeKeyAction's deltas 1:1 (arrows, brackets, Tab/Shift+Tab). */
export function dialEffect(action: DialAction): DialEffect {
  switch (action) {
    case 'move-left':
      return { move: { dx: -MOVE_STEP, dz: 0 } };
    case 'move-right':
      return { move: { dx: MOVE_STEP, dz: 0 } };
    case 'move-up':
      return { move: { dx: 0, dz: -MOVE_STEP } };
    case 'move-down':
      return { move: { dx: 0, dz: MOVE_STEP } };
    case 'rotate-left':
      return { rotate: { deg: -ROTATE_STEP } };
    case 'rotate-right':
      return { rotate: { deg: ROTATE_STEP } };
    case 'zoom-in':
      return { zoom: { dir: 1 } };
    case 'zoom-out':
      return { zoom: { dir: -1 } };
    case 'orbit-left':
      return { orbit: { dYaw: -ORBIT_STEP, dPitch: 0 } };
    case 'orbit-right':
      return { orbit: { dYaw: ORBIT_STEP, dPitch: 0 } };
    case 'orbit-up':
      return { orbit: { dYaw: 0, dPitch: ORBIT_STEP } };
    case 'orbit-down':
      return { orbit: { dYaw: 0, dPitch: -ORBIT_STEP } };
    case 'select-next':
      return { cycle: { dir: 1 } };
    case 'select-previous':
      return { cycle: { dir: -1 } };
    case 'reset-layout':
      return { reset: true };
    case 'done':
      return { done: true };
    default:
      return {};
  }
}

/** Rotation controls and the ring are disabled while a Dancer is selected. */
export function isDisabledFor(action: DialAction | 'ring', isDancer: boolean): boolean {
  return isDancer && (action === 'rotate-left' || action === 'rotate-right' || action === 'ring');
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The dial is one circle; every control sits inside it. */
export const DIAL_SIZE: { w: number; h: number } = { w: 248, h: 248 };
export const DIAL_CENTRE = { x: DIAL_SIZE.w / 2, y: DIAL_SIZE.h / 2 };
const T = 44; // Min_Touch_Size
/** Radius of the inner move pad and of the outer ring of controls (centres). */
export const PAD_RADIUS = 46;
export const RING_RADIUS = 100;
/** Outer ring, clockwise from the top in degrees: 12 controls, 30 degrees apart, offset 15 from the pad axes. */
export const RING_ORDER: readonly DialAction[] = [
  'zoom-in', 'orbit-up', 'rotate-right', 'orbit-right', 'select-next', 'done',
  'reset-layout', 'select-previous', 'orbit-left', 'rotate-left', 'orbit-down', 'zoom-out',
];
const at = (r: number, deg: number): Rect => {
  const a = (deg * Math.PI) / 180;
  return { x: Math.round(DIAL_CENTRE.x + r * Math.sin(a) - T / 2), y: Math.round(DIAL_CENTRE.y - r * Math.cos(a) - T / 2), w: T, h: T };
};
const layout = {} as Record<DialAction, Rect[]>;
RING_ORDER.forEach((a, i) => (layout[a] = [at(RING_RADIUS, 15 + i * 30)]));
layout['move-up'] = [at(PAD_RADIUS, 0)];
layout['move-right'] = [at(PAD_RADIUS, 90)];
layout['move-down'] = [at(PAD_RADIUS, 180)];
layout['move-left'] = [at(PAD_RADIUS, 270)];
/** Target rects relative to the dial's top-left. Exactly one per action, all inside the circle. */
export const DIAL_LAYOUT: Record<DialAction, Rect[]> = layout;
function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

const finite = (n: number): boolean => Number.isFinite(n);

/**
 * Picks one of four corners or bottom-centre inside `bounds`, avoiding `avoid`
 * if possible, else the candidate with the least overlap. Degenerate bounds
 * (non-finite, non-positive or smaller than the dial) give the first candidate clamped.
 */
export function placeDial(bounds: Rect, dialSize: { w: number; h: number }, avoid: Rect): Rect {
  const { w, h } = dialSize;
  const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(v, hi));
  const bx = finite(bounds.x) ? bounds.x : 0;
  const by = finite(bounds.y) ? bounds.y : 0;
  const bw = finite(bounds.w) ? bounds.w : 0;
  const bh = finite(bounds.h) ? bounds.h : 0;
  const maxX = bx + bw - w;
  const maxY = by + bh - h;
  const candidates: Rect[] = [
    { x: bx, y: by, w, h },
    { x: maxX, y: by, w, h },
    { x: bx, y: maxY, w, h },
    { x: maxX, y: maxY, w, h },
    { x: bx + (bw - w) / 2, y: maxY, w, h },
  ];
  const clampRect = (r: Rect): Rect => ({
    x: clamp(r.x, bx, Math.max(bx, maxX)),
    y: clamp(r.y, by, Math.max(by, maxY)),
    w,
    h,
  });
  if (bw <= 0 || bh <= 0 || maxX < bx || maxY < by) return clampRect(candidates[0]);
  const ok = finite(avoid.x) && finite(avoid.y) && finite(avoid.w) && finite(avoid.h);
  if (!ok) return candidates[0];
  let best = candidates[0];
  let bestArea = overlapArea(best, avoid);
  for (let i = 1; i < candidates.length && bestArea > 0; i++) {
    const a = overlapArea(candidates[i], avoid);
    if (a < bestArea) {
      best = candidates[i];
      bestArea = a;
    }
  }
  return best;
}

/** Angular change (degrees, -180..180) of the pointer around `centre` between two samples. */
export function ringAngleDelta(
  centre: { x: number; y: number },
  from: { x: number; y: number },
  to: { x: number; y: number },
): number {
  const vals = [centre.x, centre.y, from.x, from.y, to.x, to.y];
  if (!vals.every(finite)) return 0;
  const a0 = Math.atan2(from.y - centre.y, from.x - centre.x);
  const a1 = Math.atan2(to.y - centre.y, to.x - centre.x);
  let d = ((a1 - a0) * 180) / Math.PI;
  d = ((((d + 180) % 360) + 360) % 360) - 180;
  return d === -180 ? 180 : d;
}
