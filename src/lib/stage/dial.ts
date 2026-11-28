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

export const DIAL_SIZE: { w: number; h: number } = { w: 208, h: 260 };

const T = 44; // Min_Touch_Size
/**
 * Target rects relative to the dial's top-left. Exactly one per action.
 * Round part 208x208: top/bottom rows of ring targets, a T-shaped move pad
 * between them (side areas stay free for the ring drag). Pill row at y=216.
 */
export const DIAL_LAYOUT: Record<DialAction, Rect[]> = {
  'rotate-left': [{ x: 0, y: 0, w: T, h: T }],
  'zoom-in': [{ x: 55, y: 0, w: T, h: T }],
  'zoom-out': [{ x: 109, y: 0, w: T, h: T }],
  'rotate-right': [{ x: 164, y: 0, w: T, h: T }],
  'move-up': [{ x: 82, y: 48, w: T, h: T }],
  'move-left': [{ x: 30, y: 96, w: T, h: T }],
  'move-down': [{ x: 82, y: 96, w: T, h: T }],
  'move-right': [{ x: 134, y: 96, w: T, h: T }],
  'orbit-left': [{ x: 0, y: 164, w: T, h: T }],
  'orbit-up': [{ x: 55, y: 164, w: T, h: T }],
  'orbit-down': [{ x: 109, y: 164, w: T, h: T }],
  'orbit-right': [{ x: 164, y: 164, w: T, h: T }],
  'select-previous': [{ x: 2, y: 216, w: 48, h: T }],
  'select-next': [{ x: 54, y: 216, w: 48, h: T }],
  'reset-layout': [{ x: 106, y: 216, w: 48, h: T }],
  done: [{ x: 158, y: 216, w: 48, h: T }],
};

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
