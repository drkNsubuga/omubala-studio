import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  AnimationClip,
  AnimationMixer,
  Bone,
  Group,
  NumberKeyframeTrack,
  VectorKeyframeTrack,
  Skeleton,
  SkinnedMesh,
  BoxGeometry,
  MeshStandardMaterial,
  Float32BufferAttribute,
  Uint16BufferAttribute,
} from 'three';
import dancerData from '../../../data/dancers.json';
import {
  BACK_GAP,
  DANCER_SEPARATION,
  ROW_GAP,
  createDancers,
  ensureThree,
  loadDancerAssets,
  lockRootMotion,
  makeSpiritMaterial,
  patchSpiritFragment,
  placeDancers,
  validateDancerData,
  type ClipInfo,
  type DancerAssets,
} from './dancers';

// Fake loader: every load rejects. Hoisted so the dynamic import() in loadDancerAssets sees it.
vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    setMeshoptDecoder(): void {}
    loadAsync(): Promise<never> {
      return Promise.reject(new Error('fake load failure'));
    }
  },
}));

type ClipJson = { out: string; source: string; role: string; intensity: number };
const clip = (out: string, role: string, intensity = 0.5): ClipJson => ({ out, source: out, role, intensity });
const valid = (): { clips: ClipJson[] } => ({
  clips: [
    clip('idle', 'idle', 0),
    clip('step', 'step', 0.3),
    clip('step2', 'step', 0.6),
    clip('d1', 'dance', 0.5),
    clip('d2', 'dance', 0.9),
  ],
});

describe('shipped data/dancers.json (Requirements 15.12, 15.14)', () => {
  it('passes validateDancerData and is marked TBC', () => {
    expect(validateDancerData(dancerData)).toEqual({ ok: true });
    expect(dancerData.status).toBe('TBC');
  });
});

describe('validateDancerData rejections (Requirement 15.12)', () => {
  const rejects = (mutate: (d: { clips: ClipJson[] }) => void) => {
    const d = valid();
    mutate(d);
    expect(validateDancerData(d).ok).toBe(false);
  };

  it('accepts the baseline', () => {
    expect(validateDancerData(valid())).toEqual({ ok: true });
  });
  it('rejects 3 clips', () => rejects((d) => void d.clips.splice(3)));
  it('rejects 7 clips', () =>
    rejects((d) => {
      d.clips.push(clip('s3', 'step'), clip('s4', 'step'));
    }));
  it('rejects no idle', () => rejects((d) => void (d.clips[0].role = 'step')));
  it('rejects no step', () =>
    rejects((d) => {
      d.clips[1].role = 'dance';
      d.clips[2].role = 'dance';
    }));
  it('rejects 1 dance clip', () =>
    rejects((d) => {
      d.clips[4].role = 'step';
    }));
  it('rejects 4 dance clips (6-clip table, isolates the dance-count rule)', () => {
    const d = {
      clips: [
        clip('idle', 'idle', 0),
        clip('step', 'step', 0.3),
        clip('d1', 'dance', 0.4),
        clip('d2', 'dance', 0.6),
        clip('d3', 'dance', 0.8),
        clip('d4', 'dance', 0.9),
      ],
    };
    expect(d.clips).toHaveLength(6);
    const r = validateDancerData(d);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/dance/);
  });
  it('rejects a duplicate out name', () => rejects((d) => void (d.clips[4].out = 'd1')));
  it('rejects intensity below 0 and above 1', () => {
    rejects((d) => void (d.clips[1].intensity = -0.1));
    rejects((d) => void (d.clips[1].intensity = 1.1));
  });
});

describe('Spirit_Material (Requirement 15.13)', () => {
  beforeAll(async () => {
    await ensureThree();
  });

  it('is transparent with depthWrite true', () => {
    const m = makeSpiritMaterial(null);
    expect(m.transparent).toBe(true);
    expect(m.depthWrite).toBe(true);
  });

  it('survives a shader string lacking the include token', () => {
    const src = 'void main() { gl_FragColor = vec4(1.0); }';
    expect(patchSpiritFragment(src)).toBe(src);
    const m = makeSpiritMaterial(null);
    const shader = { fragmentShader: src, uniforms: {} as Record<string, unknown> };
    expect(() => m.onBeforeCompile(shader as never, undefined as never)).not.toThrow();
    expect(shader.fragmentShader).toBe(src);
    expect(shader.uniforms).toEqual({});
  });
});

describe('loadDancerAssets (Requirement 16.2)', () => {
  it('surfaces a rejected load as a rejected promise', async () => {
    await expect(loadDancerAssets('/')).rejects.toThrow('fake load failure');
  });
});

// Synthetic rig with the real rig's bone set and T-pose world positions (metres).
// [name, parent, world x, world y]
const RIG: [string, string | null, number, number][] = [
  ['root', null, 0, 0],
  ['pelvis', 'root', 0, 0.949],
  ['spine_01', 'pelvis', 0, 1.072],
  ['spine_02', 'spine_01', 0, 1.178],
  ['spine_03', 'spine_02', 0, 1.29],
  ['neck_01', 'spine_03', 0, 1.5],
  ['Head', 'neck_01', 0, 1.6],
  ['clavicle_l', 'spine_03', 0.03, 1.42],
  ['upperarm_l', 'clavicle_l', 0.212, 1.455],
  ['lowerarm_l', 'upperarm_l', 0.46, 1.455],
  ['hand_l', 'lowerarm_l', 0.706, 1.455],
  ['clavicle_r', 'spine_03', -0.03, 1.42],
  ['upperarm_r', 'clavicle_r', -0.212, 1.455],
  ['lowerarm_r', 'upperarm_r', -0.46, 1.455],
  ['hand_r', 'lowerarm_r', -0.706, 1.455],
];

function syntheticCharacter(omit: string[] = []): Group {
  const scene = new Group();
  const byName = new Map<string, Bone>();
  const world = new Map<string, [number, number]>();
  const bones: Bone[] = [];
  for (const [name, parent, x, y] of RIG) {
    if (omit.includes(name)) continue;
    const b = new Bone();
    b.name = name;
    const [px, py] = parent ? (world.get(parent) as [number, number]) : [0, 0];
    b.position.set(x - px, y - py, 0);
    if (parent) (byName.get(parent) as Bone).add(b);
    byName.set(name, b);
    world.set(name, [x, y]);
    bones.push(b);
  }
  const geo = new BoxGeometry(0.5, 1.8, 0.3);
  const n = geo.attributes.position.count;
  geo.setAttribute('skinIndex', new Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
  geo.setAttribute('skinWeight', new Float32BufferAttribute(new Array(n).fill(0).flatMap(() => [1, 0, 0, 0]), 4));
  const mesh = new SkinnedMesh(geo, new MeshStandardMaterial());
  mesh.add(bones[0]);
  mesh.bind(new Skeleton(bones));
  scene.add(mesh);
  return scene;
}

function syntheticAssets(omit: string[] = []): { assets: DancerAssets; table: ClipInfo[] } {
  const mk = (name: string) =>
    new AnimationClip(name, 1, [new NumberKeyframeTrack('root.position[x]', [0, 1], [0, 1])]);
  const table: ClipInfo[] = [
    { name: 'idle', role: 'idle', intensity: 0 },
    { name: 'step', role: 'step', intensity: 0.3 },
    { name: 'dance-groove', role: 'dance', intensity: 0.5 },
    { name: 'dance-celebrate', role: 'dance', intensity: 0.9 },
  ];
  const scene = () => syntheticCharacter(omit);
  const assets = {
    male: { scene: scene() },
    female: { scene: scene() },
    clips: table.map((c) => mk(c.name)),
  } as unknown as DancerAssets;
  return { assets, table };
}

describe('createDancers with reduced motion (Requirement 15.14)', () => {
  it('never advances the mixer', async () => {
    await ensureThree();
    const { assets, table } = syntheticAssets();
    const spy = vi.spyOn(AnimationMixer.prototype, 'update');
    const h = createDancers(assets, table);
    h.setSettings({ mode: 'lead', who: 'both' }, { halfWidth: 3, frontZ: 0 });
    const groove = { energy: 0.8, idle: false, bpm: 120 } as never;
    spy.mockClear();
    for (let i = 0; i < 10; i++) h.update(16, groove, 100, true);
    // Only the single zero-delta pose application per rig is allowed; no real time passes.
    for (const call of spy.mock.calls) expect(call[0]).toBe(0);
    expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
    // Contrast: without reduced motion the mixer does advance.
    spy.mockClear();
    h.update(16, groove, 100, false);
    expect(spy.mock.calls.some((c) => (c[0] as number) > 0)).toBe(true);
    h.dispose();
    spy.mockRestore();
  });
});

describe('createDancers garments (Requirement 15.13)', () => {
  const garmentNames = (root: Group): string[] => {
    const names: string[] = [];
    root.traverse((o) => {
      if (o.name.startsWith('garment-')) names.push(o.name);
    });
    return names;
  };

  it('attaches garment meshes to both sexes', async () => {
    await ensureThree();
    const { assets, table } = syntheticAssets();
    const h = createDancers(assets, table);
    h.setSettings({ mode: 'lead', who: 'both' }, { halfWidth: 3, frontZ: 0 });
    const names = garmentNames(h.group);
    expect(names.some((n) => n.startsWith('garment-male-'))).toBe(true);
    expect(names.some((n) => n.startsWith('garment-female-'))).toBe(true);
    h.dispose();
  });

  it('throws when a required bone is missing', async () => {
    await ensureThree();
    const { assets, table } = syntheticAssets(['Head']);
    const h = createDancers(assets, table);
    expect(() => h.setSettings({ mode: 'lead', who: 'both' }, { halfWidth: 3, frontZ: 0 })).toThrow(
      /bone .* not found/,
    );
    h.dispose();
  });
});

describe('lockRootMotion (root motion drift)', () => {
  // Interleaved xyz keys at t = 0, 1, 2.
  const vec = (name: string) =>
    new VectorKeyframeTrack(name, [0, 1, 2], [0.1, 0.5, 0.2, 0.9, 0.6, 0.8, 1.7, 0.4, 1.5]);

  it('holds x and z of root and pelvis, keeps y', () => {
    const clip = new AnimationClip('walk', 2, [
      vec('root.position'),
      vec('pelvis.position'),
      vec('hand_l.position'),
    ]);
    const out = lockRootMotion(clip);
    for (const name of ['root.position', 'pelvis.position']) {
      const v = Array.from(out.tracks.find((t) => t.name === name)!.values);
      expect(v).toEqual([0.1, 0.5, 0.2, 0.1, 0.6, 0.2, 0.1, 0.4, 0.2].map((n) => expect.closeTo(n, 5)));
    }
    // Other bones are untouched.
    expect(Array.from(out.tracks[2].values)).toEqual(Array.from(clip.tracks[2].values));
  });

  it('handles per-axis tracks and leaves y alone', () => {
    const clip = new AnimationClip('jog', 2, [
      new NumberKeyframeTrack('root.position[x]', [0, 1, 2], [0, 1, 2]),
      new NumberKeyframeTrack('pelvis.position[y]', [0, 1, 2], [0, 0.1, 0]),
      new NumberKeyframeTrack('pelvis.position[z]', [0, 1, 2], [3, 4, 5]),
    ]);
    const out = lockRootMotion(clip);
    expect(Array.from(out.tracks[0].values)).toEqual([0, 0, 0]);
    expect(Array.from(out.tracks[1].values)).toEqual(Array.from(clip.tracks[1].values));
    expect(Array.from(out.tracks[2].values)).toEqual([3, 3, 3]);
  });

  it('does not mutate the input clip', () => {
    const clip = new AnimationClip('walk', 2, [vec('root.position')]);
    const before = Array.from(clip.tracks[0].values);
    lockRootMotion(clip);
    expect(Array.from(clip.tracks[0].values)).toEqual(before);
  });
});

describe('placeDancers gap parameter', () => {
  const s = { mode: 'group', who: 'both' } as const;
  const area = { halfWidth: 0.8, frontZ: 0 };

  it('gap 3 vs gap 2 shifts every slot z by exactly -1 and keeps layout', () => {
    const a = placeDancers(s, area, 2);
    const b = placeDancers(s, area, 3);
    expect(a).toHaveLength(4);
    expect(b).toHaveLength(4);
    const zs = [...new Set(a.map((d) => d.z))];
    expect(zs).toHaveLength(2);
    expect(Math.abs(zs[0] - zs[1])).toBeCloseTo(ROW_GAP, 9);
    a.forEach((d, i) => {
      expect(b[i].x).toBe(d.x);
      expect(b[i].z - d.z).toBeCloseTo(-1, 9);
    });
    for (const slots of [a, b]) {
      for (let i = 0; i < slots.length; i++)
        for (let j = i + 1; j < slots.length; j++)
          expect(Math.hypot(slots[i].x - slots[j].x, slots[i].z - slots[j].z)).toBeGreaterThanOrEqual(
            DANCER_SEPARATION - 1e-9,
          );
    }
  });

  it('default gap equals BACK_GAP', () => {
    expect(placeDancers(s, area)).toEqual(placeDancers(s, area, BACK_GAP));
  });
});
