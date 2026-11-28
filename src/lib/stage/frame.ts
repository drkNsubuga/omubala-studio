// Pure camera framing and platform maths, no three.js (Requirement 17).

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

export function fitCameraToBox(
  box: Box,
  aspect: number,
  vFovDeg = CAMERA_FOV_DEG,
  pitchDeg = CAMERA_PITCH_DEG,
  fill = FRAME_FILL,
): CameraFrame {
  const bx = validBox(box) ? box : UNIT_BOX;
  const a = safeAspect(aspect);
  const p = pitchDeg * RAD;
  const sinP = Math.sin(p);
  const cosP = Math.cos(p);
  const tanV = Math.tan((vFovDeg * RAD) / 2);
  const tanH = tanV * a;
  const centre: V3 = [
    (bx.min[0] + bx.max[0]) / 2,
    (bx.min[1] + bx.max[1]) / 2,
    (bx.min[2] + bx.max[2]) / 2,
  ];

  let d = -Infinity;
  let limitedBy: CameraFrame['limitedBy'] = 'near';
  for (let i = 0; i < 8; i++) {
    const rx = (i & 1 ? bx.max[0] : bx.min[0]) - centre[0];
    const ry = (i & 2 ? bx.max[1] : bx.min[1]) - centre[1];
    const rz = (i & 4 ? bx.max[2] : bx.min[2]) - centre[2];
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

/** Hit width in px: at least `minPx`, but never beyond the neighbour pitch. */
export function hitAreaPx(projectedPx: number, pitchPx: number, minPx = 44): number {
  return Math.min(Math.max(projectedPx, minPx), pitchPx);
}
