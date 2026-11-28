// Pure Arrange mode maths: placements, clamping, separation, orbit, layout persistence
// (Requirement 22). No three.js import.

import { PICKER_IDS, type PickerId } from '../picker';
import { CAMERA_PITCH_DEG, type V3 } from './frame';
import { BASE_DEPTH, BASE_FOOTPRINT, layoutSlots } from './layout';

export interface Placement {
  x: number;
  z: number;
  /** Degrees, (-180, 180]. */
  rotY: number;
}
export interface CameraView {
  yaw: number;
  pitch: number;
  zoom: number;
}
export interface Layout {
  items: Partial<Record<PickerId, Placement>>;
  camera: CameraView;
  /** Moved dancers by key (sex-rank). Absent when none were moved. */
  dancers?: Record<string, { x: number; z: number }>;
}
export interface Pt {
  x: number;
  y: number;
}

/** Arrange_Area: extents for footprint bounding boxes. */
// Metres. Wide enough for three 1.5 m footprints side by side at any rotation (3 x 1.58 m + gaps).
export const ARENA = { minX: -3, maxX: 3, minZ: -1.2, maxZ: 1.2 } as const;
export const MIN_GAP = 0.1;
export const ROTATE_STEP = 15;
export const MOVE_STEP = 0.1;
export const YAW_MAX = 60;
export const PITCH_MIN = 12;
export const PITCH_MAX = 60;
export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 1.6;
export const DEFAULT_VIEW: CameraView = { yaw: 0, pitch: CAMERA_PITCH_DEG, zoom: 1 };
export const DEFAULT_LAYOUT: Layout = { items: {}, camera: { ...DEFAULT_VIEW } };

const RAD = Math.PI / 180;
const SEPARATE_PASSES = 32;
const SETTLE_ROUNDS = 16;
/** Extra push so floating point rounding never leaves a pair a hair inside the gap. */
const PUSH_EPS = 1e-6;

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const noNegZero = (v: number): number => (v === 0 ? 0 : v);

export function footprintHalf(rotY: number): { hx: number; hz: number } {
  const r = (num(rotY) ? rotY : 0) * RAD;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  const w = BASE_FOOTPRINT / 2;
  const d = BASE_DEPTH / 2;
  return { hx: c * w + s * d, hz: s * w + c * d };
}

/** Into (-180, 180]; a non-finite input gives 0. */
export function normaliseDeg(deg: number): number {
  if (!num(deg)) return 0;
  if (deg > -180 && deg <= 180) return noNegZero(deg);
  let m = ((deg % 360) + 360) % 360;
  if (m > 180) m -= 360;
  return noNegZero(m);
}

function clampRange(v: number, lo: number, hi: number): number {
  if (hi < lo) return (lo + hi) / 2;
  return v < lo ? lo : v > hi ? hi : v;
}

export function clampToPlatform(p: Placement, area: typeof ARENA = ARENA): Placement {
  const { hx, hz } = footprintHalf(p.rotY);
  return {
    x: clampRange(num(p.x) ? p.x : 0, area.minX + hx, area.maxX - hx),
    z: clampRange(num(p.z) ? p.z : 0, area.minZ + hz, area.maxZ - hz),
    rotY: p.rotY,
  };
}

function apart(a: Placement, b: Placement, gap: number): boolean {
  const ha = footprintHalf(a.rotY);
  const hb = footprintHalf(b.rotY);
  return Math.abs(a.x - b.x) >= ha.hx + hb.hx + gap || Math.abs(a.z - b.z) >= ha.hz + hb.hz + gap;
}

function allApart(items: readonly Placement[], gap: number): boolean {
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) if (!apart(items[i], items[j], gap)) return false;
  }
  return true;
}

export function separate(items: readonly Placement[], gap: number = MIN_GAP): Placement[] {
  const out = items.map((p) => ({ ...p }));
  if (allApart(out, gap)) return out;
  for (let pass = 0; pass < SEPARATE_PASSES; pass++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        if (apart(a, b, gap)) continue;
        const ha = footprintHalf(a.rotY);
        const hb = footprintHalf(b.rotY);
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const px = ha.hx + hb.hx + gap - Math.abs(dx);
        const pz = ha.hz + hb.hz + gap - Math.abs(dz);
        if (px <= pz) {
          const half = px / 2 + PUSH_EPS;
          const s = dx < 0 ? -1 : 1; // dx 0: index order, i goes to -x
          a.x -= s * half;
          b.x += s * half;
        } else {
          const half = pz / 2 + PUSH_EPS;
          const s = dz < 0 ? -1 : 1;
          a.z -= s * half;
          b.z += s * half;
        }
      }
    }
    if (allApart(out, gap)) break;
  }
  return out;
}

function inside(p: Placement): boolean {
  const { hx, hz } = footprintHalf(p.rotY);
  return (
    p.x >= ARENA.minX + hx - 1e-9 &&
    p.x <= ARENA.maxX - hx + 1e-9 &&
    p.z >= ARENA.minZ + hz - 1e-9 &&
    p.z <= ARENA.maxZ - hz + 1e-9
  );
}

/** Room a placement has to move along an axis in direction s (+1 or -1) before leaving ARENA. */
function room(p: Placement, axis: 'x' | 'z', s: number): number {
  const { hx, hz } = footprintHalf(p.rotY);
  if (axis === 'x') return Math.max(0, s > 0 ? ARENA.maxX - hx - p.x : p.x - (ARENA.minX + hx));
  return Math.max(0, s > 0 ? ARENA.maxZ - hz - p.z : p.z - (ARENA.minZ + hz));
}

/** Pushes one overlapping pair apart along one axis, using each side's room to the wall. */
function pushPair(a: Placement, b: Placement, gap: number): boolean {
  const ha = footprintHalf(a.rotY);
  const hb = footprintHalf(b.rotY);
  const axes: ('x' | 'z')[] = [];
  const px = ha.hx + hb.hx + gap - Math.abs(b.x - a.x);
  const pz = ha.hz + hb.hz + gap - Math.abs(b.z - a.z);
  axes.push(px <= pz ? 'x' : 'z', px <= pz ? 'z' : 'x');
  for (const axis of axes) {
    const d = axis === 'x' ? b.x - a.x : b.z - a.z;
    const sep = axis === 'x' ? ha.hx + hb.hx + gap : ha.hz + hb.hz + gap;
    for (const s of d < 0 ? [-1, 1] : [1, -1]) {
      // b ends up on side s of a: needed travel = sep - s * d.
      const need = sep - s * d + PUSH_EPS;
      const ra = room(a, axis, -s);
      const rb = room(b, axis, s);
      if (ra + rb < need) continue;
      let ma = Math.min(need / 2, ra);
      let mb = need - ma;
      if (mb > rb) {
        mb = rb;
        ma = need - mb;
      }
      if (axis === 'x') {
        a.x -= s * ma;
        b.x += s * mb;
      } else {
        a.z -= s * ma;
        b.z += s * mb;
      }
      return true;
    }
  }
  return false;
}

/** Last resort: one row along x in the current x order, rotations kept. Always fits for up to 3. */
function packRow(items: readonly Placement[]): Placement[] | null {
  const order = items.map((p, i) => ({ p, i })).sort((u, v) => u.p.x - v.p.x || u.i - v.i);
  const halves = order.map(({ p }) => footprintHalf(p.rotY).hx);
  const total = halves.reduce((s, h) => s + 2 * h, 0) + MIN_GAP * (order.length - 1) + PUSH_EPS * order.length;
  if (total > ARENA.maxX - ARENA.minX) return null;
  const out: Placement[] = new Array(items.length);
  let x = -total / 2;
  order.forEach(({ p, i }, k) => {
    x += halves[k];
    out[i] = clampToPlatform({ x, z: p.z, rotY: p.rotY });
    x += halves[k] + MIN_GAP + PUSH_EPS;
  });
  return out;
}

/** Never throws; null when the constraints cannot be met. */
export function settle(items: readonly Placement[]): Placement[] | null {
  try {
    const cur = items.map((p) => clampToPlatform(p));
    for (let round = 0; round < SETTLE_ROUNDS * 4; round++) {
      if (allApart(cur, MIN_GAP) && cur.every(inside)) return cur;
      for (let i = 0; i < cur.length; i++) {
        for (let j = i + 1; j < cur.length; j++) {
          if (!apart(cur[i], cur[j], MIN_GAP)) pushPair(cur[i], cur[j], MIN_GAP);
        }
      }
    }
    if (allApart(cur, MIN_GAP) && cur.every(inside)) return cur;
    const row = packRow(cur);
    return row && allApart(row, MIN_GAP) && row.every(inside) ? row : null;
  } catch {
    return null;
  }
}
export function applyTwist(rotY: number, angleDeltaDeg: number): number {
  return normaliseDeg(rotY + angleDeltaDeg);
}

export function snapRotation(deg: number, step: number = ROTATE_STEP): number {
  const s = num(step) && step > 0 ? step : ROTATE_STEP;
  if (!num(deg)) return 0;
  return normaliseDeg(Math.round(deg / s) * s);
}

export function orbitClamp(view: CameraView): CameraView {
  const f = (v: unknown, lo: number, hi: number, dflt: number): number =>
    num(v) ? noNegZero(Math.min(hi, Math.max(lo, v))) : dflt;
  return {
    yaw: f(view?.yaw, -YAW_MAX, YAW_MAX, DEFAULT_VIEW.yaw),
    pitch: f(view?.pitch, PITCH_MIN, PITCH_MAX, DEFAULT_VIEW.pitch),
    zoom: f(view?.zoom, ZOOM_MIN, ZOOM_MAX, DEFAULT_VIEW.zoom),
  };
}

export function orbitPosition(frame: { target: V3; distance: number }, view: CameraView): V3 {
  const d = frame.distance * view.zoom;
  const yaw = view.yaw * RAD;
  const pitch = view.pitch * RAD;
  const cp = Math.cos(pitch);
  return [
    frame.target[0] + d * Math.sin(yaw) * cp,
    frame.target[1] + d * Math.sin(pitch),
    frame.target[2] + d * Math.cos(yaw) * cp,
  ];
}

/** Twist (degrees) and pinch scale from two pointers. Scale is 1 when either distance is 0. */
export function gestureDelta(prev: [Pt, Pt], cur: [Pt, Pt]): { angleDeg: number; scale: number } {
  const vec = (pts: [Pt, Pt]) => ({ x: pts[1].x - pts[0].x, y: pts[1].y - pts[0].y });
  const a = vec(prev);
  const b = vec(cur);
  const da = Math.hypot(a.x, a.y);
  const db = Math.hypot(b.x, b.y);
  const angle = normaliseDeg((Math.atan2(b.y, b.x) - Math.atan2(a.y, a.x)) / RAD);
  const scale = da > 0 && db > 0 && Number.isFinite(da / db) ? db / da : 1;
  return { angleDeg: angle, scale };
}

export function defaultPlacements(ids: readonly PickerId[], aspect: number): Placement[] {
  const slots = layoutSlots(ids.length, aspect);
  return ids.map((_, i) => ({ x: slots[i].x, z: slots[i].z, rotY: 0 }));
}

export function resolvePlacements(
  ids: readonly PickerId[],
  layout: Layout,
  aspect: number,
): Placement[] {
  const defaults = defaultPlacements(ids, aspect);
  const wanted = ids.map((id, i) => {
    const saved = layout.items[id];
    return saved ? { ...saved } : defaults[i];
  });
  return settle(wanted) ?? defaults;
}

function parseView(raw: unknown): CameraView {
  const o = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return orbitClamp({ yaw: o.yaw as number, pitch: o.pitch as number, zoom: o.zoom as number });
}

/** Never throws. */
const DANCER_KEY = /^(male|female)-\d{1,2}$/;
export const DANCER_LIMIT = { minX: -4, maxX: 4, minZ: -5, maxZ: 1.5 } as const;
function parseDancers(raw: unknown): Record<string, { x: number; z: number }> | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, { x: number; z: number }> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!DANCER_KEY.test(k) || Object.keys(out).length >= 8) continue;
    if (v === null || typeof v !== 'object') continue;
    const { x, z } = v as Record<string, unknown>;
    if (!num(x) || !num(z)) continue;
    out[k] = {
      x: noNegZero(Math.min(DANCER_LIMIT.maxX, Math.max(DANCER_LIMIT.minX, x))),
      z: noNegZero(Math.min(DANCER_LIMIT.maxZ, Math.max(DANCER_LIMIT.minZ, z))),
    };
  }
  return Object.keys(out).length ? out : undefined;
}
export function parseLayout(raw: unknown): Layout {
  try {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      return { items: {}, camera: { ...DEFAULT_VIEW } };
    }
    const obj = raw as Record<string, unknown>;
    const items: Partial<Record<PickerId, Placement>> = {};
    const rawItems = obj.items;
    if (rawItems !== null && typeof rawItems === 'object' && !Array.isArray(rawItems)) {
      const src = rawItems as Record<string, unknown>;
      for (const id of PICKER_IDS) {
        const e = Object.prototype.hasOwnProperty.call(src, id) ? src[id] : undefined;
        if (e === null || typeof e !== 'object' || Array.isArray(e)) continue;
        const { x, z, rotY } = e as Record<string, unknown>;
        if (!num(x) || !num(z) || !num(rotY)) continue;
        const c = clampToPlatform({ x, z, rotY: normaliseDeg(rotY) });
        items[id] = { x: noNegZero(c.x), z: noNegZero(c.z), rotY: c.rotY };
      }
    }
    const out: Layout = { items, camera: parseView(obj.camera) };
    const d = parseDancers(obj.dancers);
    if (d) out.dancers = d;
    return out;
  } catch {
    return { items: {}, camera: { ...DEFAULT_VIEW } };
  }
}

export function serialiseLayout(layout: Layout): string {
  const items: Partial<Record<PickerId, Placement>> = {};
  for (const id of PICKER_IDS) {
    const p = layout.items[id];
    if (p) items[id] = { x: p.x, z: p.z, rotY: p.rotY };
  }
  const c = layout.camera;
  const d = layout.dancers && Object.keys(layout.dancers).length ? { dancers: layout.dancers } : {};
  return JSON.stringify({ items, camera: { yaw: c.yaw, pitch: c.pitch, zoom: c.zoom }, ...d });
}

export type ArrangeKey =
  | { type: 'move'; dx: number; dz: number }
  | { type: 'rotate'; deg: number }
  | { type: 'cycle'; dir: 1 | -1 }
  | { type: 'exit' };

export function arrangeKeyAction(code: string, shift: boolean): ArrangeKey | null {
  switch (code) {
    case 'ArrowLeft':
      return { type: 'move', dx: -MOVE_STEP, dz: 0 };
    case 'ArrowRight':
      return { type: 'move', dx: MOVE_STEP, dz: 0 };
    case 'ArrowUp': // away from the camera, which looks along -z
      return { type: 'move', dx: 0, dz: -MOVE_STEP };
    case 'ArrowDown':
      return { type: 'move', dx: 0, dz: MOVE_STEP };
    case 'BracketLeft':
      return { type: 'rotate', deg: -ROTATE_STEP };
    case 'BracketRight':
      return { type: 'rotate', deg: ROTATE_STEP };
    case 'Tab':
      return { type: 'cycle', dir: shift ? -1 : 1 };
    case 'Escape':
      return { type: 'exit' };
    default:
      return null;
  }
}

export function nextSelection(
  ids: readonly PickerId[],
  current: PickerId | null,
  dir: 1 | -1,
): PickerId | null | 'leave' {
  if (ids.length === 0) return 'leave';
  const idx = current === null ? -1 : ids.indexOf(current);
  if (idx < 0) return dir === 1 ? ids[0] : ids[ids.length - 1];
  const next = idx + dir;
  return next < 0 || next >= ids.length ? 'leave' : ids[next];
}
