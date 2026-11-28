// Pure camera framing and platform maths, no three.js (Requirement 17).

import { DANCER_RADIUS, DEFAULT_CHARACTER_HEIGHT, WALK_RADIUS } from './stage-dims';

export type V3 = readonly [number, number, number];
export interface Box {
  min: V3;
  max: V3;
}

export const CAMERA_FOV_DEG = 50;
export const CAMERA_PITCH_DEG = 14; // low eye line: instruments large in front, dancers 5 m behind still in view
/** Outermost point reaches this fraction of the half-extent. */
export const FRAME_FILL = 0.92;
export const NEAR_CLEARANCE = 0.1;

export interface CameraFrame {
  position: V3;
  target: V3;
  distance: number;
  limitedBy: 'width' | 'height' | 'near';
}

const RAD = Math.PI / 180;

function safeAspect(aspect: number): number {
  return Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
}

function validBox(box: Box): boolean {
  for (let i = 0; i < 3; i++) {
    const lo = box.min[i];
    const hi = box.max[i];
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi < lo) return false;
  }
  return true;
}

const UNIT_BOX: Box = { min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] };

/**
 * Closed-form camera fit for any point list. Target is the bounding-box centre of the finite
 * points (empty -> origin). Each point gives width/height/near candidate distances; the max wins.
 * Exact w.r.t. projectToNdc: |ndc| <= fill and depth > 0 for every finite input point.
 */
export function fitCameraToPoints(
  points: readonly V3[],
  aspect: number,
  vFovDeg = CAMERA_FOV_DEG,
  pitchDeg = CAMERA_PITCH_DEG,
  fill = FRAME_FILL,
): CameraFrame {
  const pts = points.filter((q) => Number.isFinite(q[0]) && Number.isFinite(q[1]) && Number.isFinite(q[2]));
  const lo: [number, number, number] = [Infinity, Infinity, Infinity];
  const hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const q of pts) {
    for (let i = 0; i < 3; i++) {
      if (q[i] < lo[i]) lo[i] = q[i];
      if (q[i] > hi[i]) hi[i] = q[i];
    }
  }
  const centre: V3 = pts.length
    ? [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]
    : [0, 0, 0];
  const a = safeAspect(aspect);
  const p = pitchDeg * RAD;
  const sinP = Math.sin(p);
  const cosP = Math.cos(p);
  const tanV = Math.tan((vFovDeg * RAD) / 2);
  const tanH = tanV * a;

  let d = -Infinity;
  let limitedBy: CameraFrame['limitedBy'] = 'near';
  const list: readonly V3[] = pts.length ? pts : [centre];
  for (const q of list) {
    const rx = q[0] - centre[0];
    const ry = q[1] - centre[1];
    const rz = q[2] - centre[2];
    const ca = Math.abs(rx);
    const cb = Math.abs(ry * cosP - rz * sinP);
    const cc = -ry * sinP - rz * cosP; // along forward (0, -sin p, -cos p)
    const w = ca / (fill * tanH) - cc;
    const h = cb / (fill * tanV) - cc;
    const n = NEAR_CLEARANCE - cc;
    if (w > d) { d = w; limitedBy = 'width'; }
    if (h > d) { d = h; limitedBy = 'height'; }
    if (n > d) { d = n; limitedBy = 'near'; }
  }

  return {
    position: [centre[0], centre[1] + d * sinP, centre[2] + d * cosP],
    target: centre,
    distance: d,
    limitedBy,
  };
}

function cornersOf(bx: Box): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < 8; i++) {
    out.push([i & 1 ? bx.max[0] : bx.min[0], i & 2 ? bx.max[1] : bx.min[1], i & 4 ? bx.max[2] : bx.min[2]]);
  }
  return out;
}

export function fitCameraToBox(
  box: Box,
  aspect: number,
  vFovDeg = CAMERA_FOV_DEG,
  pitchDeg = CAMERA_PITCH_DEG,
  fill = FRAME_FILL,
): CameraFrame {
  return fitCameraToPoints(cornersOf(validBox(box) ? box : UNIT_BOX), aspect, vFovDeg, pitchDeg, fill);
}
// Dancer_Gap: distance in metres between the front of the instruments and the first dancer row.
// Gap_Range is [GAP_MIN, GAP_MAX] = [1.5 m, 3 m]. Narrow (portrait) screens have spare height
// but little width, so they get the deeper gap; wide screens get the shorter gap, which
// keeps the dancers' heads inside the frame. Aspect is width / height.
// TODO(cultural-review): the metre values are staging choices and TBC, not verified facts.
export const GAP_MIN_ASPECT = 0.6; // at or below this aspect, use GAP_MAX
export const GAP_MAX_ASPECT = 2.2; // at or above this aspect, use GAP_MIN
export const GAP_MAX = 3;
export const GAP_MIN = 1.5;

/**
 * Linear ramp from GAP_MAX (aspect <= GAP_MIN_ASPECT) to GAP_MIN (aspect >= GAP_MAX_ASPECT),
 * clamped. A non-finite or non-positive aspect is treated as aspect 1.
 */
export function dancerGapForAspect(aspect: number): number {
  const a = safeAspect(aspect);
  const t = (a - GAP_MIN_ASPECT) / (GAP_MAX_ASPECT - GAP_MIN_ASPECT);
  const clamped = Math.min(1, Math.max(0, t));
  return GAP_MAX - clamped * (GAP_MAX - GAP_MIN);
}

/** Projects a world point; returns [ndcX, ndcY, depth] (depth along the camera forward axis). */
export function projectToNdc(
  frame: CameraFrame,
  aspect: number,
  vFovDeg: number,
  p: V3,
  pitchDeg = CAMERA_PITCH_DEG,
): [number, number, number] {
  const pr = pitchDeg * RAD;
  const sinP = Math.sin(pr);
  const cosP = Math.cos(pr);
  const tanV = Math.tan((vFovDeg * RAD) / 2);
  const tanH = tanV * safeAspect(aspect);
  const rx = p[0] - frame.target[0];
  const ry = p[1] - frame.target[1];
  const rz = p[2] - frame.target[2];
  const a = rx;
  const b = ry * cosP - rz * sinP;
  const c = -ry * sinP - rz * cosP;
  const depth = frame.distance + c;
  return [a / (tanH * depth), b / (tanV * depth), depth];
}

/** Half the visible width at world depth `z` (distance along forward from the camera). */
export function frustumHalfWidthAt(frame: CameraFrame, aspect: number, vFovDeg: number, z: number): number {
  void frame;
  return Math.tan((vFovDeg * RAD) / 2) * safeAspect(aspect) * z;
}

/** Platform box: footprint grown by `margin` (max 0.3) and `backExtent` towards the back, y -0.12..0. */
export function platformFor(box: Box, margin = 0.25, backExtent = 0): Box {
  const m = Math.min(0.3, Math.max(0, margin));
  const back = Math.max(0, backExtent);
  return {
    min: [box.min[0] - m, -0.12, box.min[2] - m - back],
    max: [box.max[0] + m, 0, box.max[2] + m],
  };
}

// Clearance above a dancer's head so the head is not cropped at the frame edge.
export const HEAD_MARGIN = 0.15; // TODO(cultural-review) staging clearance, TBC

/**
 * Per home: 8 points, the 4 floor corners at +-(WALK_RADIUS + DANCER_RADIUS) in x and z, and the same
 * 4 corners at head height. A dancer wandering to a corner has its head there, so head corners are needed.
 */
export function dancerExtentPoints(homes: readonly V3[]): V3[] {
  const r = WALK_RADIUS + DANCER_RADIUS;
  const out: V3[] = [];
  for (const [x, y, z] of homes) {
    out.push([x - r, y, z - r], [x + r, y, z - r], [x - r, y, z + r], [x + r, y, z + r]);
    const hy = y + DEFAULT_CHARACTER_HEIGHT + HEAD_MARGIN;
    out.push([x - r, hy, z - r], [x + r, hy, z - r], [x - r, hy, z + r], [x + r, hy, z + r]);
  }
  return out;
}

/** Hit width in px: at least `minPx`, but never beyond the neighbour pitch. */
export function hitAreaPx(projectedPx: number, pitchPx: number, minPx = 44): number {
  return Math.min(Math.max(projectedPx, minPx), pitchPx);
}
