import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildGarment, type Sex } from './garments';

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
    ['male', 6],
    ['female', 9],
  ])('%s: parents %i meshes to bones with about 2000 triangles at most', (sex, count) => {
    const root = rig();
    const meshes = buildGarment(sex, root, new THREE.MeshStandardMaterial(), THREE);
    expect(meshes).toHaveLength(count);
    for (const m of meshes) expect(m.parent && (m.parent as THREE.Bone).isBone).toBe(true);
    const total = meshes.reduce((n, m) => n + tri(m), 0);
    expect(total).toBeGreaterThan(1000);
    expect(total).toBeLessThanOrEqual(2600);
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
    expect(new Set(made).size).toBe(2);
  });
});

