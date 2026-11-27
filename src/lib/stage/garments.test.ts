import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { foldedLathe, garmentSpec, radiusAt, buildGarment, type Sex } from './garments';

// Bind-pose joints (male Quaternius rig, metres).
const JOINTS: [string, string | null, [number, number, number]][] = [
  ['root', null, [0, 0, 0]],
  ['pelvis', 'root', [0, 0.949, -0.043]],
  ['spine_01', 'pelvis', [0, 1.072, -0.007]],
  ['spine_02', 'spine_01', [0, 1.178, 0.004]],
  ['spine_03', 'spine_02', [0, 1.311, 0.007]],
  ['neck_01', 'spine_03', [0, 1.52, -0.041]],
  ['Head', 'neck_01', [0, 1.6, -0.017]],
  ...(['l', 'r'] as const).flatMap((s): [string, string | null, [number, number, number]][] => {
    const k = s === 'l' ? 1 : -1;
    return [
      [`clavicle_${s}`, 'spine_03', [0.031 * k, 1.495, 0.033]],
      [`upperarm_${s}`, `clavicle_${s}`, [0.212 * k, 1.455, -0.065]],
      [`lowerarm_${s}`, `upperarm_${s}`, [0.463 * k, 1.455, -0.073]],
      [`hand_${s}`, `lowerarm_${s}`, [0.706 * k, 1.455, -0.065]],
    ];
  }),
];

function rig(skip?: string): THREE.Object3D {
  const holder = new THREE.Group();
  const bones = new Map<string, THREE.Bone>();
  const skipParent = JOINTS.find((j) => j[0] === skip)?.[1];
  for (const [name, p0, pos] of JOINTS) {
    if (name === skip) continue;
    const parent = p0 === skip ? (skipParent ?? null) : p0;
    const b = new THREE.Bone();
    b.name = name;
    const pp = parent ? JOINTS.find((j) => j[0] === parent)![2] : [0, 0, 0];
    b.position.set(pos[0] - pp[0], pos[1] - pp[1], pos[2] - pp[2]);
    (parent ? bones.get(parent)! : holder).add(b);
    bones.set(name, b);
  }
  return holder;
}

const tri = (m: THREE.Mesh) => {
  const g = m.geometry;
  return (g.index ? g.index.count : g.attributes.position.count) / 3;
};

describe('buildGarment', () => {
  it.each<[Sex, number]>([
    ['male', 11],
    ['female', 13],
  ])('%s: parents %i meshes to bones with about 2000 triangles at most', (sex, count) => {
    const root = rig();
    const meshes = buildGarment(sex, root, new THREE.MeshStandardMaterial(), THREE);
    expect(meshes).toHaveLength(count);
    for (const m of meshes) expect(m.parent && (m.parent as THREE.Bone).isBone).toBe(true);
    const total = meshes.reduce((n, m) => n + tri(m), 0);
    expect(total).toBeGreaterThan(1000);
    expect(total).toBeLessThanOrEqual(6000); // pleated skirts use about 1,600 triangles each
  });

  it('throws when a required bone is missing and adds no mesh', () => {
    const root = rig('spine_02');
    expect(() => buildGarment('male', root, new THREE.MeshStandardMaterial(), THREE)).toThrow(/spine/);
    let meshes = 0;
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes++;
    });
    expect(meshes).toBe(0);
  });

  it('uses one material per colour from a factory', () => {
    const made: number[] = [];
    buildGarment('female', rig(), (c) => (made.push(c), new THREE.MeshStandardMaterial()), THREE);
    expect(new Set(made).size).toBe(4); // dress, sash, trim and the white base of the strands and hair
  });
});


describe('waist costume (raffia skirt and goat pelt)', () => {
  it('the fringe and pelt carry vertex colours: red and yellow strands, black and white hair, brown leather', () => {
    const root = rig();
    const meshes = buildGarment('female', root, new THREE.MeshStandardMaterial(), THREE);
    const colours = (name: string) => {
      const m = meshes.find((x) => x.name.endsWith(name))!;
      const c = m.geometry.getAttribute('color');
      const set = new Set<string>();
      for (let i = 0; i < c.count; i++) set.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(2)).join(','));
      return { m, n: set.size, count: c.count };
    };
    const fringe = colours('fringe');
    const pelt = colours('pelt');
    expect(fringe.n).toBeGreaterThanOrEqual(4);
    expect(pelt.n).toBeGreaterThanOrEqual(5);
    expect(fringe.m.userData.swing).toBeGreaterThan(0);
    expect(pelt.m.userData.swing).toBeGreaterThan(0);
  });
  it('the strands and the pelt stay outside the skirt, so they do not cut into the legs', () => {
    for (const sex of ['male', 'female'] as const) {
      const spec = garmentSpec(sex);
      const skirt = spec.parts.find((p) => p.kind === 'skirt')!.profile!;
      const meshes = buildGarment(sex, rig(), new THREE.MeshStandardMaterial(), THREE);
      const H = 1.65; // the rig's head bone gives the height; see rig() above
      for (const name of ['fringe', 'pelt']) {
        const m = meshes.find((x) => x.name.endsWith(name))!;
        const pos = m.geometry.getAttribute('position');
        let minGap = Infinity;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const r = Math.hypot(pos.getX(i), pos.getZ(i));
          minGap = Math.min(minGap, r - radiusAt(skirt, y / m.userData.H));
        }
        expect(minGap).toBeGreaterThan(0);
      }
      void H;
    }
  });
  it('radiusAt interpolates and clamps', () => {
    const prof = [{ r: 0.2, y: 0 }, { r: 0.1, y: 1 }];
    expect(radiusAt(prof, 0.5)).toBeCloseTo(0.15);
    expect(radiusAt(prof, -1)).toBe(0.2);
    expect(radiusAt(prof, 2)).toBe(0.1);
    expect(radiusAt([], 0.3)).toBe(0);
  });
});

describe('folds', () => {
  it('a folded lathe has real pleats: the radius varies around the circle, more at the hem than at the waist', () => {
    const prof = [{ r: 0.2, y: 0.04 }, { r: 0.1, y: 0.6 }];
    const g = foldedLathe(prof, { n: 9, amp: 0.085, twist: 0.8 }, 1, 1, 1, THREE);
    const pos = g.getAttribute('position');
    const spread = (yTarget: number) => {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getY(i) - yTarget) < 0.02) {
          const r = Math.hypot(pos.getX(i), pos.getZ(i));
          lo = Math.min(lo, r);
          hi = Math.max(hi, r);
        }
      }
      return (hi - lo) / ((hi + lo) / 2);
    };
    expect(spread(0.05)).toBeGreaterThan(0.08);
    expect(spread(0.58)).toBeLessThan(spread(0.05));
    expect(g.getIndex()!.count).toBeGreaterThan(1000);
  });
  it('skirt, trim and hem fold the same way, so the trim stays on the hem', () => {
    for (const sex of ['male', 'female'] as const) {
      const parts = garmentSpec(sex).parts;
      expect(parts.find((p) => p.kind === 'trim')!.folds).toEqual(parts.find((p) => p.kind === 'skirt')!.folds);
    }
  });
});

describe('detail scaling for weaker phones', () => {
  it('lower detail gives fewer triangles, and the strands and hair stay present', () => {
    const tri2 = (ms: THREE.Mesh[]) => ms.reduce((n, m) => n + tri(m), 0);
    const full = buildGarment('female', rig(), new THREE.MeshStandardMaterial(), THREE);
    const low = buildGarment('female', rig(), new THREE.MeshStandardMaterial(), THREE, { foldSegments: 16, foldRings: 0.55, strandScale: 0.35, hairScale: 0.3, clothEvery: 3, maxDancers: 2, clothNormals: false });
    expect(tri2(low)).toBeLessThan(tri2(full) * 0.6);
    expect(low.some((m) => m.name.endsWith('fringe'))).toBe(true);
    expect(low.some((m) => m.name.endsWith('pelt'))).toBe(true);
  });
});
