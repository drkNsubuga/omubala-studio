// Dancer_Garment (Requirement 15.13). The Quaternius bodies only wear underwear painted into
// the skin texture, so a plain garment is built in code and parented to the rig bones:
//   male   -> kanzu shape (long plain ankle-length robe with sleeves)
//   female -> gomesi shape (floor-length dress, raised puffed shoulders, plain sash)
// garmentSpec is pure (no three import). buildGarment receives the three namespace so this
// module stays free of a runtime dependency and of an import cycle with dancers.ts.
import type { Material, Mesh, Object3D, Bone } from 'three';

type ThreeNs = typeof import('three');

export type Sex = 'male' | 'female';

/** Fractions of character height. Property 48 checks the spec against these. */
export const SHOULDER_FRACTION = 0.82;
export const ANKLE_FRACTION = 0.06;

export interface GarmentPart {
  kind: 'body' | 'skirt' | 'sleeve' | 'shoulderPuff' | 'sash';
  /** Bone the mesh is parented to (matched by name). */
  bone: RegExp;
  /** Sleeves: bone at the far end of the segment (gives the direction). */
  end?: RegExp;
  /** Lathe profile, ascending y, r and y as fractions of character height. */
  profile?: { r: number; y: number }[];
  /** Lathe depth squash (front to back / side to side). */
  depth?: number;
  /** Sleeve or puff radius, fraction of character height. */
  radius?: number;
  /** Sleeve length, fraction of character height. */
  length?: number;
  /** Puff lift above the bone, fraction of character height. */
  lift?: number;
  /** One plain colour. No map, pattern, emblem or text. */
  color: number;
}

export interface GarmentSpec {
  sex: Sex;
  top: number; // highest covered point (fraction of height)
  bottom: number; // lowest covered point (fraction of height)
  parts: GarmentPart[];
  status: 'TBC';
}

const PELVIS = /^(pelvis|hips)$/i;
const SPINE_01 = /^spine[._]?01$/i;
const SPINE_02 = /^spine[._]?02$/i;
const HEAD = /^head$/i;
const arm = (base: 'upperarm' | 'lowerarm' | 'hand', side: 'l' | 'r'): RegExp =>
  new RegExp(`^${base === 'hand' ? 'hand' : base.replace('arm', '_?arm')}[._]${side}$`, 'i');

// TODO(cultural-review): garment shapes, colours and names (kanzu, gomesi) are not validated by a
// Ugandan musician or cultural institution. Plain single colours only, no patterns or emblems.
const KANZU_COLOR = 0xe6dfcc; // TBC
const GOMESI_COLOR = 0x2a9d8f; // TBC
const GOMESI_SASH_COLOR = 0xe0b050; // TBC

function sleeves(color: number, radius: number): GarmentPart[] {
  const out: GarmentPart[] = [];
  for (const s of ['l', 'r'] as const) {
    out.push({ kind: 'sleeve', bone: arm('upperarm', s), end: arm('lowerarm', s), radius, length: 0.15, color });
    out.push({ kind: 'sleeve', bone: arm('lowerarm', s), end: arm('hand', s), radius: radius * 0.9, length: 0.145, color });
  }
  return out;
}

/** Pure and total. */
export function garmentSpec(sex: Sex): GarmentSpec {
  if (sex === 'male') {
    return {
      sex,
      top: 0.862,
      bottom: 0.04,
      status: 'TBC',
      parts: [
        {
          kind: 'body',
          bone: SPINE_02,
          depth: 0.85,
          color: KANZU_COLOR,
          profile: [
            { r: 0.112, y: 0.58 },
            { r: 0.112, y: 0.68 },
            { r: 0.116, y: 0.77 },
            { r: 0.116, y: 0.82 },
            { r: 0.095, y: 0.848 },
            { r: 0.038, y: 0.862 },
          ],
        },
        {
          kind: 'skirt',
          bone: PELVIS,
          color: KANZU_COLOR,
          profile: [
            { r: 0.19, y: 0.04 },
            { r: 0.178, y: 0.12 },
            { r: 0.162, y: 0.24 },
            { r: 0.147, y: 0.36 },
            { r: 0.134, y: 0.46 },
            { r: 0.126, y: 0.54 },
            { r: 0.118, y: 0.62 },
          ],
        },
        ...sleeves(KANZU_COLOR, 0.046),
      ],
    };
  }
  return {
    sex,
    top: 0.862,
    bottom: 0.04,
    status: 'TBC',
    parts: [
      {
        kind: 'body',
        bone: SPINE_02,
        depth: 0.85,
        color: GOMESI_COLOR,
        profile: [
          { r: 0.084, y: 0.6 },
          { r: 0.086, y: 0.66 },
          { r: 0.094, y: 0.74 },
          { r: 0.098, y: 0.8 },
          { r: 0.094, y: 0.836 },
          { r: 0.08, y: 0.852 },
          { r: 0.036, y: 0.862 },
        ],
      },
      {
        kind: 'skirt',
        bone: PELVIS,
        color: GOMESI_COLOR,
        profile: [
          { r: 0.235, y: 0.04 },
          { r: 0.218, y: 0.12 },
          { r: 0.192, y: 0.24 },
          { r: 0.163, y: 0.36 },
          { r: 0.138, y: 0.46 },
          { r: 0.122, y: 0.54 },
          { r: 0.098, y: 0.6 },
          { r: 0.09, y: 0.64 },
        ],
      },
      {
        kind: 'sash',
        bone: SPINE_01,
        depth: 0.92,
        color: GOMESI_SASH_COLOR,
        profile: [
          { r: 0.099, y: 0.58 },
          { r: 0.106, y: 0.592 },
          { r: 0.106, y: 0.632 },
          { r: 0.099, y: 0.645 },
        ],
      },
      { kind: 'shoulderPuff', bone: arm('upperarm', 'l'), radius: 0.052, lift: 0.016, color: GOMESI_COLOR },
      { kind: 'shoulderPuff', bone: arm('upperarm', 'r'), radius: 0.052, lift: 0.016, color: GOMESI_COLOR },
      ...sleeves(GOMESI_COLOR, 0.04),
    ],
  };
}

export type GarmentMaterial = Material | ((color: number, part: GarmentPart) => Material);

function findBone(root: Object3D, pattern: RegExp): Bone {
  let found: Bone | null = null;
  root.traverse((o) => {
    if (!found && (o as Bone).isBone && pattern.test(o.name)) found = o as Bone;
  });
  if (!found) throw new Error(`garments: bone ${pattern} not found`);
  return found;
}

/**
 * Builds the garment meshes and parents each to its bone. The rig must be in bind pose.
 * Throws when a required bone is missing. Dimensions come from the head bone height, so the
 * garment scales with the character.
 */
export function buildGarment(
  sex: Sex,
  skeletonRoot: Object3D,
  material: GarmentMaterial,
  three: ThreeNs,
): Mesh[] {
  const { Matrix4, Vector3, Vector2, Quaternion, LatheGeometry, CylinderGeometry, SphereGeometry, Mesh: M } = three;
  const spec = garmentSpec(sex);

  skeletonRoot.updateMatrixWorld(true);
  const rootInv = new Matrix4().copy(skeletonRoot.matrixWorld).invert();
  const rel = (b: Object3D) => new Matrix4().multiplyMatrices(rootInv, b.matrixWorld);
  const posOf = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);

  // Resolve every bone first, so a missing one throws before any mesh exists.
  const head = findBone(skeletonRoot, HEAD);
  const bones = spec.parts.map((p) => ({
    bone: findBone(skeletonRoot, p.bone),
    end: p.end ? findBone(skeletonRoot, p.end) : null,
  }));
  const H = posOf(rel(head)).y * 1.1; // character height from the head bone, TBC estimate

  const meshes: Mesh[] = [];
  spec.parts.forEach((p, i) => {
    const { bone, end } = bones[i];
    const boneRel = rel(bone);
    const boneInv = new Matrix4().copy(boneRel).invert();
    const bp = posOf(boneRel);
    let geo;
    const desired = new Matrix4();

    if (p.profile) {
      const pts = p.profile.map((q) => new Vector2(q.r * H, q.y * H));
      geo = new LatheGeometry(pts, 32);
      geo.scale(1, 1, p.depth ?? 1);
      desired.makeTranslation(bp.x, 0, bp.z);
    } else if (p.kind === 'sleeve' && end) {
      const dir = posOf(rel(end)).sub(bp).normalize();
      const len = (p.length ?? 0.15) * H;
      const r = (p.radius ?? 0.04) * H;
      geo = new CylinderGeometry(r, r * 1.12, len, 16, 3, true);
      geo.translate(0, len / 2, 0);
      const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir);
      const start = bp.clone().addScaledVector(dir, -0.01 * H);
      desired.compose(start, q, new Vector3(1, 1, 1));
    } else {
      const r = (p.radius ?? 0.05) * H;
      geo = new SphereGeometry(r, 14, 8);
      geo.scale(1, 0.85, 1);
      desired.makeTranslation(bp.x, bp.y + (p.lift ?? 0) * H, bp.z);
    }

    const mat = typeof material === 'function' ? material(p.color, p) : material;
    const mesh = new M(geo, mat);
    mesh.name = `garment-${sex}-${p.kind}`;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false; // parented to animated bones
    new Matrix4().multiplyMatrices(boneInv, desired).decompose(mesh.position, mesh.quaternion, mesh.scale);
    bone.add(mesh);
    meshes.push(mesh);
  });
  return meshes;
}
