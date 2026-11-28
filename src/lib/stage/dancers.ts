// Realistic dancers (Requirement 15, 16.2). Quaternius CC0 characters, shared rig.
// The pure functions (pickClip, playbackRate, placeDancers, validateDancerData) have no
// runtime dependency on three. three and the three addons are loaded with dynamic
// import() inside loadDancerAssets so they stay in the lazy Stage chunk.
import type {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Bone,
  Group,
  IUniform,
  Material,
  Mesh as ThreeMesh,
  MeshStandardMaterial,
  Quaternion as ThreeQuaternion,
  Vector3 as ThreeVector3,
  Object3D,
  Texture,
} from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { dancerFrame } from '../dancer';
import { DANCER_RADIUS, DEFAULT_CHARACTER_HEIGHT } from './stage-dims';
import type { Groove } from '../groove';
import { buildGarment, type GarmentPart } from './garments';
import { FULL_DETAIL, type Detail } from './quality';
import { applySway, springStep, type Spring, type SwayData } from './cloth-sway';
import { skinBumpTexture, stripeTexture, weaveTexture } from './textures';
import { intensityScale, separateFrom, walkStart, walkStep, type WalkState } from './dance-walk';
import { CLOTH_REST, DANCE_START, clothStep, dancePose, jiggleDrive, liftFlex, lockToHit, stepState, type ClothState, type DanceState } from './dance-motion';

import type { DancerMode, DancerWho } from '../settings';
export type { DancerMode, DancerWho };
export type ClipRole = 'idle' | 'step' | 'dance';
export interface ClipInfo {
  name: string;
  role: ClipRole;
  intensity: number;
}

export const SWAY_ENERGY = 0.08; // below this, or idle: sway
export const HYSTERESIS = 0.12; // keep the current clip if it is nearly as good
export const CROSSFADE_S = 0.6; // Req 15.8
export const MIN_DWELL_MS = 2500; // minimum time on a clip, except to or from idle
export const CLIP_BPM = 110; // TBC: tempo at which a clip plays at speed 1, tuned by eye
export const RATE_MIN = 0.75;
export const RATE_MAX = 1.5; // Req 15.9

export const DANCER_SEPARATION = 0.7; // minimum distance between two dancers
export { DANCER_RADIUS };
export const BACK_GAP = 5; // metres: first row 5 m behind the instruments (1 unit = 1 m)
export const ROW_GAP = 1.2;
export const PREFERRED_SPACING = 1.1;
/** Keeps row 0 strictly behind `frontZ - BACK_GAP` (Property 40 is a strict inequality). */
export const DEPTH_MARGIN = 0.01;

export const REPICK_MS = 250;
export { DEFAULT_CHARACTER_HEIGHT };
export const RIM_POWER = 2.5;
export const SPIRIT_TINT = 0x8a7cc8; // darkening violet multiplier on the skin texture
export const SPIRIT_GLOW = 0x7c5cff; // same colour as the instrument glow

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

// ---------------------------------------------------------------------------
// pickClip / playbackRate
// ---------------------------------------------------------------------------

/** Deterministic and total: never throws. Returns a clip name or null when there are no clips. */
export function pickClip(
  groove: Pick<Groove, 'energy' | 'idle'>,
  clips: readonly ClipInfo[],
  current?: string,
  rank = 0,
): string | null {
  if (!clips || clips.length === 0) return null;
  const energy = clamp01(groove.energy);
  const quiet = groove.idle === true || energy < SWAY_ENERGY;

  let candidates: ClipInfo[];
  if (quiet) {
    candidates = clips.filter((c) => c.role === 'idle');
    if (candidates.length === 0) {
      const lowest = [...clips].sort(
        (a, b) => a.intensity - b.intensity || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
      )[0];
      candidates = [lowest];
    }
  } else {
    candidates = clips.filter((c) => c.role === 'step' || c.role === 'dance');
    if (candidates.length === 0) candidates = [...clips];
  }

  const dist = (c: ClipInfo): number => Math.abs(c.intensity - energy);
  const sorted = [...candidates].sort(
    (a, b) =>
      dist(a) - dist(b) ||
      a.intensity - b.intensity ||
      (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
  const n = sorted.length;
  const r = Number.isFinite(rank) ? Math.floor(rank) : 0;
  const target = sorted[((r % n) + n) % n];

  if (current !== undefined) {
    const cur = sorted.find((c) => c.name === current);
    if (cur && dist(cur) <= dist(target) + HYSTERESIS) return cur.name;
  }
  return target.name;
}

export function playbackRate(bpm: number): number {
  if (!Number.isFinite(bpm) || bpm <= 0) return 1;
  return Math.min(RATE_MAX, Math.max(RATE_MIN, bpm / CLIP_BPM));
}

// ---------------------------------------------------------------------------
// placeDancers
// ---------------------------------------------------------------------------

export interface DancerSlot {
  sex: 'male' | 'female';
  x: number;
  z: number;
  phase: number;
  rank: number;
}

export const dancerKey = (s: { sex: string; rank: number }): string => s.sex + '-' + s.rank;

export function dancerCount(mode: DancerMode, who: DancerWho): number {
  if (mode === 'off') return 0;
  if (mode === 'lead') return who === 'both' ? 2 : 1;
  return who === 'both' ? 4 : 3;
}

export function placeDancers(
  s: { mode: DancerMode; who: DancerWho },
  area: { halfWidth: number; frontZ: number },
  gap: number = BACK_GAP,
): DancerSlot[] {
  const count = dancerCount(s.mode, s.who);
  if (count === 0) return [];

  // Order: leads first (male, then female), then extras alternating the sexes.
  const sexes: ('male' | 'female')[] =
    s.who === 'both' ? ['male', 'female'] : [s.who];
  const order: { sex: 'male' | 'female'; rank: number }[] = [];
  for (const sex of sexes) order.push({ sex, rank: 0 });
  let extra = 1;
  while (order.length < count) {
    order.push({ sex: sexes[(order.length - sexes.length) % sexes.length], rank: extra++ });
  }

  const hw = Number.isFinite(area.halfWidth) ? area.halfWidth : 0;
  const frontZ = Number.isFinite(area.frontZ) ? area.frontZ : 0;
  const usable = 2 * Math.max(0, hw - DANCER_RADIUS);
  const cols = Math.floor(usable / DANCER_SEPARATION) + 1;

  const slots: DancerSlot[] = [];
  let index = 0;
  let row = 0;
  while (index < count) {
    const m = Math.min(cols, count - index);
    const spacing =
      m > 1
        ? Math.max(DANCER_SEPARATION, Math.min(PREFERRED_SPACING, usable / (m - 1)))
        : 0;
    const z = frontZ - gap - DEPTH_MARGIN - row * ROW_GAP;
    for (let c = 0; c < m; c++) {
      const o = order[index];
      slots.push({
        sex: o.sex,
        x: (c - (m - 1) / 2) * spacing,
        z,
        phase: index / count,
        rank: o.rank,
      });
      index++;
    }
    row++;
  }
  return slots;
}

// ---------------------------------------------------------------------------
// validateDancerData
// ---------------------------------------------------------------------------

export function validateDancerData(
  json: unknown,
): { ok: true } | { ok: false; reason: string } {
  const bad = (reason: string) => ({ ok: false as const, reason });
  if (typeof json !== 'object' || json === null) return bad('not an object');
  const clips = (json as { clips?: unknown }).clips;
  if (!Array.isArray(clips)) return bad('clips must be an array');
  if (clips.length < 4 || clips.length > 6) return bad('clips must hold 4 to 6 entries');
  const seen = new Set<string>();
  const roles: Record<ClipRole, number> = { idle: 0, step: 0, dance: 0 };
  for (const c of clips) {
    if (typeof c !== 'object' || c === null) return bad('clip is not an object');
    const { out, role, intensity } = c as Record<string, unknown>;
    if (typeof out !== 'string' || out.length === 0) return bad('clip out name missing');
    if (seen.has(out)) return bad(`duplicate clip name ${out}`);
    seen.add(out);
    if (role !== 'idle' && role !== 'step' && role !== 'dance') return bad(`bad role for ${out}`);
    if (typeof intensity !== 'number' || !Number.isFinite(intensity) || intensity < 0 || intensity > 1) {
      return bad(`intensity for ${out} must be in [0, 1]`);
    }
    roles[role]++;
  }
  if (roles.idle < 1) return bad('needs at least one idle clip');
  if (roles.step < 1) return bad('needs at least one step clip');
  if (roles.dance < 2 || roles.dance > 3) return bad('needs 2 to 3 dance clips');
  return { ok: true };
}

// ---------------------------------------------------------------------------
// lockRootMotion
// ---------------------------------------------------------------------------

const ROOT_POSITION_TRACK = /^(?:.*[./])?(root|pelvis)\.position(?:\[(x|y|z)\])?$/i;

/**
 * Returns a copy of the clip whose root and pelvis horizontal (x and z) position keys are held at
 * their first value, so walk or jog clips do not translate the dancer. Vertical (y) bob is kept.
 * The input clip is not modified.
 */
export function lockRootMotion(clip: AnimationClip): AnimationClip {
  const out = clip.clone();
  for (const track of out.tracks) {
    const m = ROOT_POSITION_TRACK.exec(track.name);
    if (!m || track.values.length === 0) continue;
    const axis = m[2]?.toLowerCase();
    const v = track.values;
    if (axis === 'y') continue;
    if (axis === 'x' || axis === 'z') {
      v.fill(v[0]);
    } else if (v.length % 3 === 0) {
      for (let i = 3; i < v.length; i += 3) {
        v[i] = v[0];
        v[i + 2] = v[2];
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Runtime (three + addons), loaded lazily
// ---------------------------------------------------------------------------

type ThreeNs = typeof import('three');
interface Runtime {
  three: ThreeNs;
  clone: (o: Object3D) => Object3D;
}
let runtime: Runtime | null = null;

/** Loads three only; used by makeSpiritMaterial callers that skip the model loader (tests). */
export async function ensureThree(): Promise<ThreeNs> {
  if (!runtime) {
    const three = await import('three');
    runtime = { three, clone: (o) => o.clone(true) };
  }
  return runtime.three;
}

function needRuntime(): Runtime {
  if (!runtime) throw new Error('dancers: call loadDancerAssets (or ensureThree) first');
  return runtime;
}

export interface DancerAssets {
  male: GLTF;
  female: GLTF;
  clips: AnimationClip[];
}

export async function loadDancerAssets(baseUrl: string): Promise<DancerAssets> {
  const [three, loaderMod, meshoptMod, skelMod] = await Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
    import('three/addons/utils/SkeletonUtils.js'),
  ]);
  const loader = new loaderMod.GLTFLoader();
  loader.setMeshoptDecoder(meshoptMod.MeshoptDecoder);
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const [male, female, anims] = await Promise.all([
    loader.loadAsync(`${base}models/dancer-male.glb`),
    loader.loadAsync(`${base}models/dancer-female.glb`),
    loader.loadAsync(`${base}models/dancers-anims.glb`),
  ]);
  runtime = { three, clone: (o) => skelMod.clone(o) };
  return { male, female, clips: anims.animations };
}

// ---------------------------------------------------------------------------
// Spirit_Material
// ---------------------------------------------------------------------------

export interface SpiritUniforms {
  uRimColor: IUniform;
  uRimPower: IUniform<number>;
  uGlow: IUniform<number>;
}

export function createSpiritUniforms(): SpiritUniforms {
  const { Color } = needRuntime().three;
  return {
    uRimColor: { value: new Color(SPIRIT_GLOW) },
    uRimPower: { value: RIM_POWER },
    uGlow: { value: 0.4 },
  };
}

const COMMON_TOKEN = '#include <common>';
const EMISSIVE_TOKEN = '#include <emissivemap_fragment>';

/** Pure string patch; returns the input unchanged when either include token is missing. */
export function patchSpiritFragment(fragmentShader: string): string {
  if (!fragmentShader.includes(COMMON_TOKEN) || !fragmentShader.includes(EMISSIVE_TOKEN)) {
    return fragmentShader;
  }
  return fragmentShader
    .replace(
      COMMON_TOKEN,
      `${COMMON_TOKEN}\nuniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uGlow;`,
    )
    .replace(
      EMISSIVE_TOKEN,
      `${EMISSIVE_TOKEN}\n` +
        'float fres = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), uRimPower);\n' +
        'totalEmissiveRadiance += uRimColor * fres * uGlow;',
    );
}

/**
 * Dark tint over the source skin texture plus a translucent fresnel rim. The body stays
 * fully covered (the texture and tint apply to every mesh), so there is no bare skin read.
 */
export function makeSpiritMaterial(
  source?: { map?: Texture | null; normalMap?: Texture | null; roughnessMap?: Texture | null } | null,
  uniforms: SpiritUniforms = createSpiritUniforms(),
): MeshStandardMaterial {
  const { MeshStandardMaterial: Std, Color } = needRuntime().three;
  const mat = new Std({
    map: source?.map ?? null,
    // Keep the source's fine skin detail (pores, folds) when the file has it, so skin is not a flat plastic colour.
    normalMap: source?.normalMap ?? null,
    roughnessMap: source?.roughnessMap ?? null,
    color: new Color(SPIRIT_TINT),
    roughness: source?.roughnessMap ? 1 : 0.78,
    metalness: 0,
    transparent: true,
    opacity: 1,
    depthWrite: true,
    emissive: new Color(SPIRIT_GLOW),
    emissiveIntensity: 0.12,
  });
  mat.userData.spiritUniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    const patched = patchSpiritFragment(shader.fragmentShader);
    if (patched === shader.fragmentShader) return; // token missing: plain emissive translucent body
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimPower = uniforms.uRimPower;
    shader.uniforms.uGlow = uniforms.uGlow;
    shader.fragmentShader = patched;
  };
  mat.customProgramCacheKey = () => 'spirit-rim-v1';
  return mat;
}

// ---------------------------------------------------------------------------
// createDancers
// ---------------------------------------------------------------------------

const LEG_BONE = /^(thigh|calf|foot|ball)/i;
/**
 * Removes triangles whose three corners are all weighted mainly to a leg bone. Returns how many were removed.
 * Does nothing when the attributes are missing, when no triangle matches, or when every triangle would go.
 */
export const LEG_KEEP_FRACTION = 0.17; // leg skin below this share of the body height stays, so the lower legs show under the hem
export function removeLegTriangles(
  geo: {
    getAttribute(n: string): { getComponent(i: number, k: number): number; count?: number } | undefined;
    getIndex(): { count: number; getX(i: number): number } | null;
    setIndex(a: number[]): unknown;
  },
  boneNames: readonly string[],
  keepBelowFraction: number = LEG_KEEP_FRACTION,
): number {
  const pos = geo.getAttribute('position');
  let minY = Infinity;
  let maxY = -Infinity;
  if (pos && typeof pos.count === 'number') {
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getComponent(i, 1);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const cutY = Number.isFinite(minY) && maxY > minY ? minY + keepBelowFraction * (maxY - minY) : -Infinity;
  const skinIndex = geo.getAttribute('skinIndex');
  const skinWeight = geo.getAttribute('skinWeight');
  const index = geo.getIndex();
  if (!skinIndex || !skinWeight || !index) return 0;
  const isLeg = boneNames.map((n) => LEG_BONE.test(n.replace(/[._]/g, '')));
  const legVertex = (i: number): boolean => {
    let best = 0;
    let bestW = -1;
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k);
      if (w > bestW) {
        bestW = w;
        best = skinIndex.getComponent(i, k);
      }
    }
    return isLeg[best] === true;
  };
  const kept: number[] = [];
  for (let t = 0; t + 2 < index.count; t += 3) {
    const a = index.getX(t);
    const b = index.getX(t + 1);
    const c = index.getX(t + 2);
    const above = !pos || (pos.getComponent(a, 1) >= cutY && pos.getComponent(b, 1) >= cutY && pos.getComponent(c, 1) >= cutY);
    if (!(above && legVertex(a) && legVertex(b) && legVertex(c))) kept.push(a, b, c);
  }
  const removed = (index.count - kept.length) / 3;
  if (kept.length === 0 || removed === 0) return 0;
  geo.setIndex(kept);
  return removed;
}

export interface DancersHandle {
  group: Group;
  setSettings(
    s: { mode: DancerMode; who: DancerWho },
    /** gap: metres from the instruments to the first row (defaults to BACK_GAP). */
    area: { halfWidth: number; frontZ: number; gap?: number },
  ): void;
  update(dtMs: number, g: Groove, msSinceHit: number, reducedMotion: boolean): void;
  isVisible(): boolean;
  /** Detail for the next setSettings (fold density, strand and hair counts, cloth update rate, dancer cap). */
  setDetail(d: Detail): void;
  detail(): Detail;
  /** Saved positions by dancer key (sex-rank); applied on the next setSettings and by moveTo. */
  setOverrides(o: Record<string, { x: number; z: number }>): void;
  overrides(): Record<string, { x: number; z: number }>;
  /** Key of the dancer that owns this object, or null. */
  keyOf(obj: { parent: unknown; userData?: Record<string, unknown> } | null): string | null;
  positionOf(key: string): { x: number; z: number } | null;
  /** Others' positions, for separation. */
  positions(): { key: string; x: number; z: number }[];
  moveTo(key: string, x: number, z: number): void;
  clearOverrides(): void;
  dispose(): void;
}

/** Bones the dance overlay rotates, found by name; any missing one disables the overlay for that rig. */
interface DanceBones {
  pelvis: Bone;
  spine1: Bone;
  spine2: Bone;
  spine3: Bone;
  head: Bone;
  thigh: [Bone, Bone];
  calf: [Bone, Bone];
  foot: [Bone, Bone];
  upper: [Bone, Bone];
  lower: [Bone, Bone];
  legLen: number;
}

interface Rig {
  slot: DancerSlot;
  model: Object3D;
  baseY: number;
  dance: DanceState;
  /** Soft hip shake spring (female dancers). */
  jig: Spring;
  walk: WalkState;
  cloth: { mesh: ThreeMesh; p: ThreeVector3; q: ThreeQuaternion; swing: number; st: ClothState; sway: SwayData | null; heavy: boolean; soft: boolean; sx: Spring; sz: Spring }[];
  bones: DanceBones | null;
  holder: Group;
  mixer: AnimationMixer;
  actions: Map<string, AnimationAction>;
  current: string | null;
  action: AnimationAction | null;
  sinceSwitchMs: number;
  sinceRepickMs: number;
  frozen: boolean;
}

export function createDancers(
  assets: DancerAssets,
  clipTable: ClipInfo[],
  opts: { characterHeight?: number; detail?: Detail } = {},
): DancersHandle {
  const rt = needRuntime();
  const { Group: Grp, AnimationMixer: Mixer, Box3, Vector3, Mesh } = rt.three;
  const height = opts.characterHeight && opts.characterHeight > 0 ? opts.characterHeight : DEFAULT_CHARACTER_HEIGHT;

  const clipByName = new Map<string, AnimationClip>(
    assets.clips.map((c) => [c.name, lockRootMotion(c)]),
  );
  for (const c of clipTable) {
    if (!clipByName.has(c.name)) throw new Error(`dancers: clip "${c.name}" missing from animation file`);
  }

  const group = new Grp();
  group.name = 'dancers';
  const uniforms = createSpiritUniforms();
  const materials = new Map<string, MeshStandardMaterial>();
  let rigs: Rig[] = [];
  let alphaNow = 1;
  let moved: Record<string, { x: number; z: number }> = {};
  let detail: Detail = opts.detail ?? FULL_DETAIL;
  let frameNo = 0;

  const spiritFor = (orig: Material): MeshStandardMaterial => {
    let m = materials.get(orig.uuid);
    if (!m) {
      m = makeSpiritMaterial(orig as { map?: Texture | null }, uniforms);
      const bump = skinBumpTexture(); // null without a DOM
      if (bump) {
        m.bumpMap = bump;
        m.bumpScale = 0.35;
      }
      materials.set(orig.uuid, m);
    }
    return m;
  };

  // One Spirit_Material per garment colour, no map; shares the uniforms and fade with the bodies.
  const garmentMaterialFor = (color: number, part?: GarmentPart): Material => {
    const fabric = part?.fabric ?? 'plain';
    const key = `garment:${color}:${fabric}`;
    let m = materials.get(key);
    if (!m) {
      const map = fabric === 'weave' ? weaveTexture() : fabric === 'stripe' ? stripeTexture() : null;
      m = makeSpiritMaterial({ map }, uniforms);
      if (map) {
        // Cloth is matt and slightly fibrous: the weave also acts as a bump map so it catches the light.
        m.bumpMap = map;
        m.bumpScale = fabric === 'stripe' ? 0.8 : 1.4;
        m.roughness = 0.97;
      }
      m.color.setHex(color);
      if (fabric === 'fibre' || fabric === 'fur') {
        // Strand and hair colours live in the vertex colours, so the base colour is white.
        m.vertexColors = true;
        m.roughness = 1;
      }
      m.side = rt.three.DoubleSide;
      materials.set(key, m);
    }
    return m;
  };

  const clearRigs = () => {
    for (const r of rigs) {
      r.mixer.stopAllAction();
      r.mixer.uncacheRoot(r.holder);
      group.remove(r.holder);
    }
    rigs = [];
  };

  // The outfits cover the legs down to the lower calf, so the leg skin above that is never needed (once per source mesh, which clones share).
  const hideLegs = (model: Object3D) => {
    model.traverse((o) => {
      const sm = o as InstanceType<typeof Mesh> & { skeleton?: { bones: { name: string }[] } };
      if (!sm.isMesh || !sm.skeleton || !sm.geometry || sm.geometry.userData.legsCut) return;
      removeLegTriangles(sm.geometry, sm.skeleton.bones.map((b) => b.name));
      sm.geometry.userData.legsCut = true;
    });
  };
  const findBones = (model: Object3D): DanceBones | null => {
    const by = new Map<string, Bone>();
    model.traverse((o) => {
      if ((o as Bone).isBone) by.set(o.name.toLowerCase().replace(/[._]/g, ''), o as Bone);
    });
    const get = (n: string): Bone | undefined => by.get(n);
    const pair = (n: string): [Bone, Bone] | null => {
      const l = get(n + 'l');
      const r = get(n + 'r');
      return l && r ? [l, r] : null;
    };
    const pelvis = get('pelvis');
    const spine1 = get('spine01');
    const spine2 = get('spine02');
    const spine3 = get('spine03');
    const head = get('head');
    const thigh = pair('thigh');
    const calf = pair('calf');
    const foot = pair('foot');
    const upper = pair('upperarm');
    const lower = pair('lowerarm');
    if (!pelvis || !spine1 || !spine2 || !spine3 || !head || !thigh || !calf || !foot || !upper || !lower) return null;
    const a = new Vector3();
    const b = new Vector3();
    thigh[0].getWorldPosition(a);
    foot[0].getWorldPosition(b);
    const legLen = a.distanceTo(b);
    if (!(legLen > 0)) return null;
    return { pelvis, spine1, spine2, spine3, head, thigh, calf, foot, upper, lower, legLen };
  };

  // Character-space rotation applied to a bone, whatever the bone's own axes are:
  // new local = parent^-1 * R * parent * local.
  const qParent = new rt.three.Quaternion();
  const qInv = new rt.three.Quaternion();
  const qTmp = new rt.three.Quaternion();
  const AX = new Vector3(1, 0, 0);
  const AY = new Vector3(0, 1, 0);
  const AZ = new Vector3(0, 0, 1);
  const rotate = (bone: Bone, world: InstanceType<typeof rt.three.Quaternion>) => {
    const p = bone.parent;
    if (!p) return;
    p.updateWorldMatrix(true, false);
    p.getWorldQuaternion(qParent);
    qInv.copy(qParent).invert();
    qTmp.copy(qInv).multiply(world).multiply(qParent);
    bone.quaternion.premultiply(qTmp);
    bone.updateMatrix();
  };
  const R = (x: number, y: number, z: number) => {
    const q = new rt.three.Quaternion();
    const t = new rt.three.Quaternion();
    q.setFromAxisAngle(AY, y);
    q.multiply(t.setFromAxisAngle(AZ, z));
    q.multiply(t.setFromAxisAngle(AX, x));
    return q;
  };

  /** Beat-reactive overlay on top of the idle clip: hips, counter-rotating torso, low steps, arms. */
  const applyDance = (r: Rig, g: Groove, dtMs: number, msSinceHit = 1e9) => {
    const b = r.bones;
    if (!b) return;
    // A pause keeps only a small share of the intensity, so the dancer eases down and back up.
    r.dance = stepState(r.dance, g.bpm, g.energy * intensityScale(r.walk.mode), dtMs);
    r.dance = lockToHit(r.dance, g.bpm, msSinceHit);
    const p = dancePose(r.dance);
    r.model.position.y = r.baseY - p.drop * b.legLen;
    const hips = R(0, p.hipsYaw, p.hipsTilt);
    const hipsInv = hips.clone().invert();
    // Female dancers: a quick damped hip shake after each accent. Loose underdamped spring, so it wobbles twice and settles.
    if (r.slot.sex === 'female') {
      r.jig = springStep(r.jig, jiggleDrive(p, r.dance.intensity), dtMs, 260, 7);
    } else r.jig = { x: 0, v: 0 };
    const jig = r.jig.x;
    rotate(b.pelvis, R(jig * 0.05, 0, jig * 0.035).multiply(hips));
    rotate(b.spine1, R(0, p.spineYaw, p.spineTilt));
    rotate(b.spine2, R(0, p.chestYaw * 0.5, p.chestTilt * 0.5));
    rotate(b.spine3, R(0, p.chestYaw * 0.5, p.chestTilt * 0.5));
    rotate(b.head, R(0, p.headYaw, p.headTilt));
    for (let s = 0; s < 2; s++) {
      const base = p.thigh[s];
      const flex = base + liftFlex(base, p.footLift[s], b.legLen);
      // Thigh forward, calf folds back twice as far, foot stays flat. Legs counter the hip turn so the feet stay planted.
      rotate(b.thigh[s], R(-flex, 0, 0).multiply(hipsInv));
      rotate(b.calf[s], R(2 * flex, 0, 0));
      rotate(b.foot[s], R(-flex, 0, 0));
      rotate(b.upper[s], R(-p.armSwing[s], 0, 0));
      rotate(b.lower[s], R(-p.elbow, 0, 0));
    }
    // Secondary cloth: lags the hips and follows through. Pivot is the pelvis bone, rotation is in character space.
    const pelvis = b.pelvis;
    pelvis.updateWorldMatrix(true, false);
    pelvis.getWorldQuaternion(qParent);
    qInv.copy(qParent).invert();
    for (const c of r.cloth) {
      c.st = clothStep(c.st, p, c.swing, dtMs);
      const world = R(c.st.pitch, 0, c.st.tilt);
      const local = qInv.clone().multiply(world).multiply(qParent);
      c.mesh.quaternion.copy(local).multiply(c.q);
      c.mesh.position.copy(c.p).applyQuaternion(local);
      const f = c.st.flare;
      if (c.sway) {
        // Strands and hair swing on their own springs: they lag the hips, overshoot, and ripple.
        // The pelt is heavier, so it is slower and moves less.
        // Skirts and wraps are softer and move less than loose strands.
        const k = c.heavy ? 55 : c.soft ? 75 : 110;
        const damp = c.heavy ? 6 : c.soft ? 7.5 : 8;
        const reach = c.heavy ? 0.6 : c.soft ? 0.55 : 1;
        c.sx = springStep(c.sx, (-(2.0 * p.hipsTilt + 1.3 * p.hipsYaw) + jig * 0.9) * reach, dtMs, k, damp);
        c.sz = springStep(c.sz, (0.9 * p.accent + 4 * (p.footLift[0] + p.footLift[1]) + jig * 0.7) * reach, dtMs, k, damp);
        // Rewriting every vertex and normal is the costly part; slower devices do it every Nth frame.
        if (frameNo % detail.clothEvery !== 0) continue;
        const geo = c.mesh.geometry;
        const attr = geo.getAttribute('position');
        applySway(attr.array as Float32Array, c.sway, { x: c.sx.x, z: c.sz.x, flare: f, t: r.dance.cycle * Math.PI * 2, ripple: Math.min(1, 0.4 + 0.6 * r.dance.intensity + Math.abs(jig) * 0.5) });
        attr.needsUpdate = true;
        if (detail.clothNormals && c.mesh.userData.recomputeNormals) geo.computeVertexNormals(); // folds light correctly as they move
        c.mesh.scale.set(1, 1, 1);
      } else c.mesh.scale.set(f, 1, f);
    }
    r.model.updateMatrixWorld(true);
  };

  const buildRig = (slot: DancerSlot): Rig => {
    const src = slot.sex === 'male' ? assets.male : assets.female;
    const model = rt.clone(src.scene);
    model.traverse((o) => {
      const mesh = o as InstanceType<typeof Mesh>;
      if (!mesh.isMesh) return;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(spiritFor) : spiritFor(mesh.material);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    });
    hideLegs(model);
    // Dancer_Garment (Req 15.13). Throws on a missing bone so the dancer-fail path runs.
    const garment = buildGarment(slot.sex, model, garmentMaterialFor, rt.three, detail);
    const cloth = garment
      .filter((g) => typeof g.userData.swing === 'number')
      .map((g) => ({
        mesh: g,
        p: g.position.clone(),
        q: g.quaternion.clone(),
        swing: g.userData.swing as number,
        st: { ...CLOTH_REST },
        sway: (g.userData.sway as SwayData | undefined) ?? null,
        heavy: g.name.endsWith('pelt'),
        soft: /skirt|trim|body/.test(g.name),
        sx: { x: 0, v: 0 },
        sz: { x: 0, v: 0 },
      }));
    const holder = new Grp();
    holder.add(model);
    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    const scale = size.y > 0 ? height / size.y : 1;
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale; // feet on the floor
    const key = dancerKey(slot);
    const o = moved[key];
    if (o) {
      slot.x = o.x;
      slot.z = o.z;
    }
    holder.userData.dancerKey = key;
    holder.position.set(slot.x, 0, slot.z);
    group.add(holder);
    holder.updateMatrixWorld(true);
    const bones = findBones(model);
    return {
      slot,
      model,
      baseY: model.position.y,
      dance: { ...DANCE_START, cycle: slot.phase, beat: slot.phase },
      cloth,
      jig: { x: 0, v: 0 },
      walk: walkStart(1000 + Math.round(slot.phase * 1000) + slot.rank * 17 + (slot.sex === 'male' ? 0 : 5)),
      bones,
      holder,
      mixer: new Mixer(model),
      actions: new Map(),
      current: null,
      action: null,
      sinceSwitchMs: 0,
      sinceRepickMs: REPICK_MS, // pick on the first frame
      frozen: false,
    };
  };

  const actionFor = (r: Rig, name: string): AnimationAction => {
    let a = r.actions.get(name);
    if (!a) {
      a = r.mixer.clipAction(clipByName.get(name) as AnimationClip);
      r.actions.set(name, a);
    }
    return a;
  };

  const switchTo = (r: Rig, name: string) => {
    const next = actionFor(r, name);
    const clip = clipByName.get(name) as AnimationClip;
    next.reset();
    next.time = r.slot.phase * clip.duration;
    next.paused = false;
    next.play();
    if (r.action && r.action !== next) r.action.crossFadeTo(next, CROSSFADE_S, false);
    r.action = next;
    r.current = name;
    r.sinceSwitchMs = 0;
  };

  const idleClip = clipTable.find((c) => c.role === 'idle')?.name ?? null;
  const roleOf = (name: string | null): ClipRole | null =>
    name === null ? null : (clipTable.find((c) => c.name === name)?.role ?? null);

  const freeze = (r: Rig) => {
    r.mixer.stopAllAction();
    r.action = null;
    const idle = pickClip({ energy: 0, idle: true }, clipTable, undefined, 0);
    if (idle === null) return;
    const a = actionFor(r, idle);
    a.reset();
    a.time = 0;
    a.play();
    a.paused = true;
    r.action = a;
    r.current = idle;
    r.mixer.update(0);
    r.frozen = true;
  };

  return {
    group,
    setDetail(d) {
      detail = d;
    },
    detail: () => detail,
    setOverrides(o) {
      moved = { ...o };
    },
    overrides: () => ({ ...moved }),
    keyOf(obj) {
      let o = obj as { parent: unknown; userData?: Record<string, unknown> } | null;
      while (o) {
        const k = o.userData?.dancerKey;
        if (typeof k === 'string') return k;
        o = o.parent as typeof o;
      }
      return null;
    },
    positionOf(key) {
      const r = rigs.find((x) => dancerKey(x.slot) === key);
      return r ? { x: r.slot.x, z: r.slot.z } : null;
    },
    positions: () => rigs.map((r) => ({ key: dancerKey(r.slot), x: r.slot.x, z: r.slot.z })),
    moveTo(key, x, z) {
      const r = rigs.find((q) => dancerKey(q.slot) === key);
      if (!r) return;
      r.slot.x = x;
      r.slot.z = z;
      r.holder.position.set(x, 0, z);
      moved[key] = { x, z };
    },
    clearOverrides() {
      moved = {};
    },
    setSettings(s, area) {
      clearRigs();
      for (const slot of placeDancers(s, area, area.gap ?? BACK_GAP).slice(0, detail.maxDancers)) rigs.push(buildRig(slot));
      group.visible = rigs.length > 0 && alphaNow > 0;
    },
    update(dtMs, g, msSinceHit, reducedMotion) {
      const frame = dancerFrame({ phase: 0, energy: g.energy, msSinceHit, reducedMotion });
      alphaNow = frame.alpha;
      for (const m of materials.values()) m.opacity = frame.alpha;
      uniforms.uGlow.value = frame.brightness;
      group.visible = frame.alpha > 0 && rigs.length > 0;
      if (!group.visible) return;

      const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
      frameNo++;
      if (reducedMotion) {
        for (const r of rigs) {
          if (!r.frozen) freeze(r);
          r.model.position.y = r.baseY; // no dance overlay: stand tall on the floor
          r.holder.position.set(r.slot.x, 0, r.slot.z);
          r.holder.rotation.y = 0;
          r.jig = { x: 0, v: 0 };
          for (const c of r.cloth) {
            c.mesh.quaternion.copy(c.q);
            c.mesh.position.copy(c.p);
            c.mesh.scale.set(1, 1, 1);
            if (c.sway) {
              const attr = c.mesh.geometry.getAttribute('position');
              (attr.array as Float32Array).set(c.sway.base);
              attr.needsUpdate = true;
            }
          }
        }
        return; // pose stays frozen; no further mixer updates
      }
      for (const r of rigs) {
        if (r.frozen) {
          r.frozen = false;
          r.current = null; // re-pick immediately after leaving reduced motion
          r.action = null;
          r.mixer.stopAllAction();
        }
        r.sinceSwitchMs += dt;
        r.sinceRepickMs += dt;
        if (r.sinceRepickMs >= REPICK_MS) {
          r.sinceRepickMs = 0;
          // With the dance overlay the base clip is the idle stance; pace and intensity drive the rest.
          const next = r.bones && idleClip ? idleClip : pickClip(g, clipTable, r.current ?? undefined, r.slot.rank);
          if (next !== null && next !== r.current) {
            const idleInvolved = roleOf(next) === 'idle' || roleOf(r.current) === 'idle';
            if (r.current === null || idleInvolved || r.sinceSwitchMs >= MIN_DWELL_MS) switchTo(r, next);
          }
        }
        r.mixer.timeScale = r.bones ? 1 : playbackRate(g.bpm);
        r.mixer.update(dt / 1000);
        // Wander around the home spot, never closer than 0.6 m to another dancer, facing mostly the audience.
        r.walk = walkStep(r.walk, dt);
        const others = rigs.filter((o) => o !== r).map((o) => ({ x: o.holder.position.x, z: o.holder.position.z }));
        const at = separateFrom({ x: r.slot.x + r.walk.x, z: r.slot.z + r.walk.z }, others, 0.6);
        r.holder.position.set(at.x, 0, at.z);
        r.holder.rotation.y = r.walk.heading;
        applyDance(r, g, dt, msSinceHit);
      }
    },
    isVisible() {
      return group.visible && rigs.length > 0;
    },
    dispose() {
      clearRigs();
      for (const m of materials.values()) m.dispose();
      materials.clear();
    },
  };
}
