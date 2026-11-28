import { Box3, Group, Mesh, MeshStandardMaterial } from 'three';
import type { BufferGeometry, Texture } from 'three';
import type { Target } from '../../instruments';
import { BASE_FOOTPRINT } from '../layout';

/** Resting emissive glow on playable meshes; scene.ts raises it on flash. */
export const EMISSIVE_COLOR = 0x7c5cff;
export const EMISSIVE_REST = 0.18;

export interface MatOpts {
  color: number;
  map?: Texture | null;
  roughness?: number;
  metalness?: number;
  /** Playable meshes get their own emissive material so one flash does not light a neighbour. */
  glow?: boolean;
}

export function mat(o: MatOpts): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    color: o.color,
    roughness: o.roughness ?? 0.8,
    metalness: o.metalness ?? 0,
  });
  if (o.map) m.map = o.map;
  if (o.glow) {
    m.emissive.setHex(EMISSIVE_COLOR);
    m.emissiveIntensity = EMISSIVE_REST;
  }
  return m;
}

/** Adds a decorative (non-playable) mesh. */
export function deco(parent: Group, geo: BufferGeometry, material: MeshStandardMaterial): Mesh {
  const m = new Mesh(geo, material);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Adds a playable mesh tagged with the Target id (picking reads userData.targetId). */
export function playable(
  parent: Group,
  geo: BufferGeometry,
  material: MeshStandardMaterial,
  target: Target,
): Mesh {
  const m = deco(parent, geo, material);
  m.userData.targetId = target.id;
  m.name = target.id;
  return m;
}

/**
 * Position of each Target in 0..1 by ascending freqHz (0 = lowest). Falls back to
 * list order when a Target has no pitch, and to 0.5 for a single Target.
 */
export function gradeByPitch(targets: readonly Target[]): number[] {
  const n = targets.length;
  if (n <= 1) return targets.map(() => 0.5);
  const f = targets.map((t) => t.freqHz);
  const nums = f.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  if (nums.length === n) {
    const lo = Math.min(...nums);
    const hi = Math.max(...nums);
    if (hi > lo) return nums.map((x) => (x - lo) / (hi - lo));
  }
  return targets.map((_, i) => i / (n - 1));
}

/**
 * Real-world width of each instrument in metres (1 scene unit = 1 m). The xylophone is the widest.
 * Approximate sizes for a believable scale only. TODO(cultural-review): all values TBC.
 */
export const REAL_SIZE = {
  xylophone: 1.5,
  drums: 0.98,
  adungu: 0.7,
  flute: 0.55,
  endingidi: 0.35,
  enkwanzi: 0.32,
  akogo: 0.25,
  ensaasi: 0.22,
} as const;
/**
 * Wraps a built group and scales it uniformly (up or down) so its measured
 * x-extent equals BASE_FOOTPRINT, centred on x. `naturalWidth` is the fallback
 * when the group has no measurable extent. The scene scales the returned outer
 * group per slot; the inner scale stays fixed.
 */
export function fit(inner: Group, naturalWidth: number, real: number = BASE_FOOTPRINT): Group {
  const outer = new Group();
  inner.updateMatrixWorld(true);
  const box = new Box3().setFromObject(inner);
  const measured = box.isEmpty() ? 0 : box.max.x - box.min.x;
  const width = measured > 1e-6 ? measured : naturalWidth;
  const target = Math.min(BASE_FOOTPRINT, Math.max(0.1, real));
  const s = width > 1e-6 ? target / width : 1;
  inner.scale.setScalar(s);
  if (measured > 1e-6) inner.position.x = -((box.min.x + box.max.x) / 2) * s;
  if (!box.isEmpty() && box.min.y < 0) inner.position.y = -box.min.y * s; // stand on the floor (y = 0)
  outer.add(inner);
  outer.userData.width = target;
  return outer;
}
