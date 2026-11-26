// Dancer_Garment (Requirement 15.13). The Quaternius bodies only wear underwear painted into
// the skin texture, so a plain garment is built in code and parented to the rig bones:
//   male   -> fitted tunic over a wrapped waist cloth (suuka / kikoyi shape) with a waist band, hem trim and a knot tail
//   female -> gomesi shape (structured bodice, floor-length skirt, hem trim, contrast sash with tails, puffed shoulders)
// garmentSpec is pure (no three import). buildGarment receives the three namespace so this
// module stays free of a runtime dependency and of an import cycle with dancers.ts.
import type { Material, Mesh, Object3D, Bone } from 'three';

type ThreeNs = typeof import('three');

export type Sex = 'male' | 'female';

/** Fractions of character height. Property 48 checks the spec against these. */
export const SHOULDER_FRACTION = 0.82;
export const ANKLE_FRACTION = 0.06;

export interface GarmentPart {
  kind: 'body' | 'skirt' | 'sleeve' | 'shoulderPuff' | 'sash' | 'trim' | 'tail' | 'fringe' | 'pelt';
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
  /** One base colour. */
  color: number;
  /** Subtle woven look drawn in code (tinted by color). Never an emblem, symbol or text. */
  fabric: Fabric;
  /** Cloth that swings with the hips: 0 = rigid, 1 = hangs freely. */
  swing?: number;
  /** Fringe and pelt: top edge (fraction of height), hanging length and number of strands or tufts. */
  top?: number;
  hang?: number;
  count?: number;
}
/** ibre and ur use vertex colours (red and yellow strands, black and white hair) and no texture. */
export type Fabric = 'plain' | 'weave' | 'stripe' | 'fibre' | 'fur';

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
const TUNIC_COLOR = 0xe6dfcc; // TBC
const WRAP_COLOR = 0xa65e3a; // TBC
const WRAP_BAND_COLOR = 0x3d2a20; // TBC
const GOMESI_COLOR = 0x2a9d8f; // TBC
const GOMESI_SASH_COLOR = 0xe0b050; // TBC
const GOMESI_TRIM_COLOR = 0xf2dca0; // TBC

function sleeves(color: number, radius: number, fabric: Fabric): GarmentPart[] {
  const out: GarmentPart[] = [];
  for (const s of ['l', 'r'] as const) {
    out.push({ kind: 'sleeve', bone: arm('upperarm', s), end: arm('lowerarm', s), radius, length: 0.15, color, fabric });
    out.push({ kind: 'sleeve', bone: arm('lowerarm', s), end: arm('hand', s), radius: radius * 0.9, length: 0.145, color, fabric });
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
        // Fitted tunic (shirt) to the hips.
        {
          kind: 'body',
          bone: SPINE_02,
          depth: 0.85,
          color: TUNIC_COLOR,
          fabric: 'weave',
          profile: [
            { r: 0.108, y: 0.52 },
            { r: 0.106, y: 0.6 },
            { r: 0.108, y: 0.68 },
            { r: 0.114, y: 0.77 },
            { r: 0.114, y: 0.82 },
            { r: 0.095, y: 0.848 },
            { r: 0.038, y: 0.862 },
          ],
        },
        // Wrapped waist cloth (suuka / kikoyi shape), ankle to waist, swings with the hips.
        {
          kind: 'skirt',
          bone: PELVIS,
          color: WRAP_COLOR,
          fabric: 'stripe',
          swing: 0.8,
          profile: [
            { r: 0.185, y: 0.04 },
            { r: 0.172, y: 0.12 },
            { r: 0.157, y: 0.24 },
            { r: 0.143, y: 0.36 },
            { r: 0.132, y: 0.46 },
            { r: 0.126, y: 0.54 },
            { r: 0.122, y: 0.575 },
          ],
        },
        // Dark hem trim on the wrap.
        {
          kind: 'trim',
          bone: PELVIS,
          color: WRAP_BAND_COLOR,
          fabric: 'plain',
          swing: 0.8,
          profile: [
            { r: 0.19, y: 0.04 },
            { r: 0.187, y: 0.07 },
            { r: 0.18, y: 0.095 },
          ],
        },
        // Waist band holding the wrap.
        {
          kind: 'sash',
          bone: SPINE_01,
          depth: 0.92,
          color: WRAP_BAND_COLOR,
          fabric: 'stripe',
          profile: [
            { r: 0.12, y: 0.555 },
            { r: 0.127, y: 0.568 },
            { r: 0.127, y: 0.605 },
            { r: 0.118, y: 0.62 },
          ],
        },
        // Raffia skirt over the wrap, a shaggy pelt over the rear hips, and the knotted woven sash end at the front.
        { kind: 'fringe', bone: PELVIS, top: 0.6, hang: 0.22, count: 84, color: 0xffffff, fabric: 'fibre', swing: 0.8 },
        { kind: 'pelt', bone: PELVIS, top: 0.6, hang: 0.27, count: 150, color: 0xffffff, fabric: 'fur', swing: 0.6 },
        { kind: 'tail', bone: PELVIS, radius: 0.025, length: 0.2, lift: 0.04, color: WRAP_COLOR, fabric: 'stripe', swing: 1 },
        ...sleeves(TUNIC_COLOR, 0.044, 'weave'),
      ],
    };
  }
  return {
    sex,
    top: 0.862,
    bottom: 0.04,
    status: 'TBC',
    parts: [
      // Structured bodice.
      {
        kind: 'body',
        bone: SPINE_02,
        depth: 0.85,
        color: GOMESI_COLOR,
        fabric: 'weave',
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
      // Full floor-length skirt, swings with the hips.
      {
        kind: 'skirt',
        bone: PELVIS,
        color: GOMESI_COLOR,
        fabric: 'weave',
        swing: 1,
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
      // Light hem trim.
      {
        kind: 'trim',
        bone: PELVIS,
        color: GOMESI_TRIM_COLOR,
        fabric: 'stripe',
        swing: 1,
        profile: [
          { r: 0.24, y: 0.04 },
          { r: 0.236, y: 0.075 },
          { r: 0.226, y: 0.1 },
        ],
      },
      // Wide contrast sash tied at the waist.
      {
        kind: 'sash',
        bone: SPINE_01,
        depth: 0.92,
        color: GOMESI_SASH_COLOR,
        fabric: 'stripe',
        profile: [
          { r: 0.097, y: 0.572 },
          { r: 0.108, y: 0.585 },
          { r: 0.108, y: 0.64 },
          { r: 0.099, y: 0.655 },
        ],
      },
      // Raffia skirt over the gomesi skirt, a shaggy pelt over the rear hips, and the tied sash ends at the front.
      { kind: 'fringe', bone: PELVIS, top: 0.6, hang: 0.24, count: 96, color: 0xffffff, fabric: 'fibre', swing: 1 },
      { kind: 'pelt', bone: PELVIS, top: 0.6, hang: 0.27, count: 150, color: 0xffffff, fabric: 'fur', swing: 0.6 },
      { kind: 'tail', bone: PELVIS, radius: 0.03, length: 0.26, lift: 0.045, color: GOMESI_SASH_COLOR, fabric: 'stripe', swing: 1.3 },
      { kind: 'shoulderPuff', bone: arm('upperarm', 'l'), radius: 0.056, lift: 0.018, color: GOMESI_COLOR, fabric: 'weave' },
      { kind: 'shoulderPuff', bone: arm('upperarm', 'r'), radius: 0.056, lift: 0.018, color: GOMESI_COLOR, fabric: 'weave' },
      ...sleeves(GOMESI_COLOR, 0.04, 'weave'),
    ],
  };
}/** Skirt radius (fraction of height) at height y, from its lathe profile; clamped at the ends. */
export function radiusAt(profile: readonly { r: number; y: number }[], y: number): number {
  if (profile.length === 0) return 0;
  if (y <= profile[0].y) return profile[0].r;
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if (y <= b.y) return a.r + ((b.r - a.r) * (y - a.y)) / Math.max(1e-9, b.y - a.y);
  }
  return profile[profile.length - 1].r;
}
function rngOf(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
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
  const { Matrix4, Vector3, Vector2, Quaternion, LatheGeometry, CylinderGeometry, SphereGeometry, BoxGeometry, BufferGeometry, Float32BufferAttribute, Color, Mesh: M } = three;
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
  const skirtProfile = spec.parts.find((q) => q.kind === 'skirt')?.profile ?? [];
  const skirtR = (y: number) => radiusAt(skirtProfile, y);
  /** Builds a list of triangles with vertex colours from 	ri calls. */
  const makeTris = () => {
    const pos: number[] = [];
    const col: number[] = [];
    const c = new Color();
    return {
      tri(a: number[], b: number[], d: number[], ca: number, cb: number, cd: number) {
        for (const [p, hex] of [[a, ca], [b, cb], [d, cd]] as const) {
          pos.push(p[0] * H, p[1] * H, p[2] * H);
          c.setHex(hex);
          col.push(c.r, c.g, c.b);
        }
      },
      geometry() {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new Float32BufferAttribute(col, 3));
        g.computeVertexNormals();
        return g;
      },
    };
  };
  spec.parts.forEach((p, i) => {
    const { bone, end } = bones[i];
    const boneRel = rel(bone);
    const boneInv = new Matrix4().copy(boneRel).invert();
    const bp = posOf(boneRel);
    let geo;
    const desired = new Matrix4();

    if (p.kind === 'fringe') {
      // Raffia strands: long, thin, tapered, with ragged tips. Red and yellow, darker at the root.
      const rnd = rngOf(11);
      const top = p.top ?? 0.6;
      const n = p.count ?? 80;
      const mk = makeTris();
      for (let i = 0; i < n; i++) {
        const a = ((i + (rnd() - 0.5) * 0.6) / n) * Math.PI * 2;
        const len = (p.hang ?? 0.22) * (0.8 + rnd() * 0.3);
        const yR = top;
        const yM = top - len * 0.55;
        const yT = top - len;
        const rR = skirtR(yR) + 0.012;
        const rM = skirtR(yM) + 0.02 + rnd() * 0.006;
        const rT = skirtR(yT) + 0.03 + rnd() * 0.02;
        const w = 0.0135;
        const sx = Math.cos(a);
        const sz = -Math.sin(a);
        const at = (r: number, y: number, side: number): number[] => [Math.sin(a) * r + sx * side, y, Math.cos(a) * r + sz * side];
        const red = rnd() < 0.5;
        const root = red ? 0x8f2420 : 0xb88a1c;
        const mid = red ? 0xc8322b : 0xe8b82a;
        const tip = red ? 0xd9473a : 0xf3d060;
        const tipSide = (rnd() - 0.5) * 0.012;
        mk.tri(at(rR, yR, -w), at(rR, yR, w), at(rM, yM, -w * 0.8), root, root, mid);
        mk.tri(at(rR, yR, w), at(rM, yM, w * 0.8), at(rM, yM, -w * 0.8), root, mid, mid);
        mk.tri(at(rM, yM, -w * 0.8), at(rM, yM, w * 0.8), at(rT, yT, tipSide), mid, mid, tip);
      }
      geo = mk.geometry();
      desired.makeTranslation(bp.x, 0, bp.z);
    } else if (p.kind === 'pelt') {
      // Goat pelt over the rear hips: a leather panel with coarse black and white hair clumps hanging from it.
      const rnd = rngOf(23);
      const top = p.top ?? 0.6;
      const hang = p.hang ?? 0.27;
      const half = 1.05; // radians either side of straight back
      const gap = (y: number) => 0.008 + 0.037 * Math.min(1, Math.max(0, (top - y) / 0.08));
      const rad = (y: number) => skirtR(y) + gap(y) + 0.03; // outside the raffia
      const mk = makeTris();
      const NT = 10;
      const NY = 4;
      const LEATHER = 0x4a3224;
      const bottom: number[] = [];
      for (let i = 0; i <= NT; i++) bottom.push(top - hang * (0.78 + rnd() * 0.1));
      const pt = (i: number, j: number): number[] => {
        const a = Math.PI + (i / NT - 0.5) * 2 * half;
        const y = top - ((top - bottom[i]) * j) / NY;
        const r = rad(y);
        return [Math.sin(a) * r, y, Math.cos(a) * r];
      };
      for (let i = 0; i < NT; i++) {
        for (let j = 0; j < NY; j++) {
          mk.tri(pt(i, j), pt(i + 1, j), pt(i, j + 1), LEATHER, LEATHER, LEATHER);
          mk.tri(pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), LEATHER, LEATHER, LEATHER);
        }
      }
      const n = p.count ?? 140;
      const PALETTE = [0x121010, 0x1c1a18, 0xe9e4d8, 0xd8d0c0, 0x7a746a];
      let ccol = PALETTE[0];
      let ca = Math.PI;
      let cy = top - hang * 0.4;
      for (let k = 0; k < n; k++) {
        if (k % 5 === 0) {
          ccol = PALETTE[Math.floor(rnd() * PALETTE.length)];
          ca = Math.PI + (rnd() - 0.5) * 2 * half * 0.95;
          cy = top - hang * (0.15 + rnd() * 0.6);
        }
        const a = ca + (rnd() - 0.5) * 0.22;
        const y = cy + (rnd() - 0.5) * 0.05;
        const len = 0.06 + rnd() * 0.08;
        const w = 0.012 + rnd() * 0.008;
        const r0 = rad(y) + 0.004;
        const r1 = rad(y - len) + 0.018 + rnd() * 0.012;
        const sx = Math.cos(a);
        const sz = -Math.sin(a);
        const l: number[] = [Math.sin(a) * r0 - sx * w, y, Math.cos(a) * r0 - sz * w];
        const rr: number[] = [Math.sin(a) * r0 + sx * w, y, Math.cos(a) * r0 + sz * w];
        const tip: number[] = [Math.sin(a + (rnd() - 0.5) * 0.08) * r1, y - len, Math.cos(a + (rnd() - 0.5) * 0.08) * r1];
        const tipCol = ((ccol & 0xfefefe) >> 1) | 0x101010; // slightly darker at the tip
        mk.tri(l, rr, tip, ccol, ccol, tipCol);
      }
      geo = mk.geometry();
      desired.makeTranslation(bp.x, 0, bp.z);
    } else 
    if (p.profile) {
      const pts = p.profile.map((q) => new Vector2(q.r * H, q.y * H));
      geo = new LatheGeometry(pts, 32);
      geo.scale(1, 1, p.depth ?? 1);
      desired.makeTranslation(bp.x, 0, bp.z);
    } else if (p.kind === 'tail') {
      // Flat strip hanging from the waist at the front (the character faces +z), pivot at its top.
      const w = (p.radius ?? 0.03) * H * 2;
      const len = (p.length ?? 0.2) * H;
      geo = new BoxGeometry(w, len, 0.012 * H);
      geo.translate(0, -len / 2, 0);
      const yT = bp.y / H + (p.lift ?? 0);
      // At the front, outside the raffia skirt, so the knot reads over it.
      desired.makeTranslation(bp.x + 0.02 * H, bp.y + (p.lift ?? 0) * H, bp.z + (skirtR(yT) + 0.05) * H);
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
    if (p.swing) mesh.userData.swing = p.swing;
    mesh.userData.H = H; // character height in model units (used by tests)
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false; // parented to animated bones
    new Matrix4().multiplyMatrices(boneInv, desired).decompose(mesh.position, mesh.quaternion, mesh.scale);
    bone.add(mesh);
    meshes.push(mesh);
  });
  return meshes;
}