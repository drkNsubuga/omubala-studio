import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Object3D } from 'three';
import { BACK_GAP, DANCER_RADIUS, createDancers, loadDancerAssets, placeDancers } from './dancers';
import type { ClipInfo, DancersHandle } from './dancers';
import { FADE_MS, FADE_START_MS } from '../dancer';
import type { Groove } from '../groove';
import type { Target } from '../instruments';
import type { PresentationConfig } from '../motion';
import type { PickerId } from '../picker';
import type { DancerMode, DancerWho } from '../settings';
import { buildInstrument } from './builders';
import { EMISSIVE_COLOR, EMISSIVE_REST } from './builders/common';
import { CAMERA_FOV_DEG, fitCameraToBox, frustumHalfWidthAt, hitAreaPx, platformFor } from './frame';
import type { CameraFrame } from './frame';
import {
  BEAT_BASE,
  MAX_SPARKS,
  beatLightIntensity,
  beatPulse,
  frameCapFor,
  isSlow,
  rippleFrame,
  shouldRenderFrame,
  sparkAlpha,
  spawnSparks,
  stepSparks,
} from './fx';
import type { Spark } from './fx';
import { layoutSlots } from './layout';
import { disposeTextures } from './textures';

// three.js Stage (Requirement 14). Named imports only; no loaders, no three/examples, no asset files.

export interface StageOptions {
  onPlay(id: string): void;
  onRelease(id: string): void;
  /** Transparent canvas so the Ghost_Dancer behind shows through. */
  transparent?: boolean;
  /** Called once when the dancers cannot be loaded or built; the instruments keep working. */
  onDancerFail?(): void;
}

export interface GrooveSample {
  groove: Groove;
  /** Milliseconds since the last Target hit; drives the dancer fade. */
  msSinceHit: number;
}

export interface StageHandle {
  setInstruments(groups: { pickerId: PickerId; targets: Target[] }[]): void;
  flash(targetId: string, on: boolean): void;
  setPresentation(p: PresentationConfig): void;
  resize(w: number, h: number): void;
  labelPositions(): { targetId: string; x: number; y: number }[];
  /** Dancer settings. Assets load lazily, and only while mode is not off. */
  setDancers(s: { mode: DancerMode; who: DancerWho }): void;
  /** Read each rendered frame; feeds the dancers and the Beat_Light. */
  setGrooveSource(fn: (() => GrooveSample) | null): void;
  setBatterySaver(on: boolean): void;
  /** Adds to the reduction that presentation.animation === false already gives. */
  setReducedMotion(on: boolean): void;
  dispose(): void;
}

export const MAX_PIXEL_RATIO = 1.5;
export const SHADOW_MAP_SIZE = 512;
export const BACKGROUND_COLOR = 0x07060f;
export const PRESS_MS = 120;
const PRESS_DEPTH = 0.03;
const FLASH_INTENSITY = 1.1;
const FLASH_COLOR_STATIC = 0xffffff;

// ---------- pure helpers (testable without WebGL) ----------

/** Minimal structural view of a three.js Intersection (object plus parent chain). */
export interface HitLike {
  object: { userData?: Record<string, unknown>; parent?: HitLike['object'] | null };
}

/** Returns the targetId of the first intersection (nearest first) whose object or ancestor carries one. */
export function pickTarget(intersections: readonly HitLike[]): string | null {
  for (const hit of intersections) {
    let o: HitLike['object'] | null | undefined = hit.object;
    while (o) {
      const id = o.userData?.targetId;
      if (typeof id === 'string') return id;
      o = o.parent;
    }
  }
  return null;
}

/** Tracks which Target each active pointer pressed (multi-touch). */
export class PointerTracker {
  private readonly held = new Map<number, string>();
  press(pointerId: number, targetId: string): string | undefined {
    const previous = this.held.get(pointerId);
    this.held.set(pointerId, targetId);
    return previous;
  }
  release(pointerId: number): string | undefined {
    const id = this.held.get(pointerId);
    this.held.delete(pointerId);
    return id;
  }
  get size(): number {
    return this.held.size;
  }
  clear(): string[] {
    const ids = [...this.held.values()];
    this.held.clear();
    return ids;
  }
}

export interface PointerRouterOptions extends StageOptions {
  flash?(targetId: string, on: boolean): void;
}

/** Turns per-pointer ray hits into onPlay/onRelease calls. A miss does nothing. */
export function createPointerRouter(opts: PointerRouterOptions) {
  const tracker = new PointerTracker();
  const releaseId = (id: string) => {
    opts.onRelease(id);
    opts.flash?.(id, false);
  };
  return {
    tracker,
    down(pointerId: number, intersections: readonly HitLike[]): string | null {
      const id = pickTarget(intersections);
      if (id === null) return null;
      const stale = tracker.press(pointerId, id);
      if (stale !== undefined) releaseId(stale);
      opts.flash?.(id, true);
      opts.onPlay(id);
      return id;
    },
    up(pointerId: number): string | null {
      const id = tracker.release(pointerId);
      if (id === undefined) return null;
      releaseId(id);
      return id;
    },
    releaseAll(): void {
      for (const id of tracker.clear()) releaseId(id);
    },
  };
}

export interface Lights {
  sun: DirectionalLight;
  hemi: HemisphereLight;
}

/** One shadow-casting DirectionalLight plus one HemisphereLight. Needs no renderer. */
export function buildLights(): Lights {
  const sun = new DirectionalLight(0xc9c2ff, 1.6);
  sun.position.set(3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  const cam = sun.shadow.camera;
  cam.left = -5;
  cam.right = 5;
  cam.top = 5;
  cam.bottom = -5;
  cam.near = 1;
  cam.far = 16;
  const hemi = new HemisphereLight(0x6a5acd, 0x120b1f, 0.7);
  return { sun, hemi };
}

const SPARKS_PER_HIT = 10;
const RIPPLE_POOL = 6;
const RIPPLE_MS_TOTAL = 450; // matches fx RIPPLE_MS
const MAX_STEP_MS = 50;
const QUIET_ENERGY = 0.08; // tech.md: the Stage drops to 30 fps while groove energy is below this
const SLOW_SAMPLE_FRAMES = 60;
const MAX_SAMPLE_GAP_MS = 100; // a longer gap means the loop was idle, not slow
const IDLE_SAMPLE: GrooveSample = {
  groove: { bpm: 0, energy: 0, isDrumGroove: false, idle: true },
  msSinceHit: 1e9,
};

export function clampPixelRatio(dpr: number): number {
  return Math.min(Number.isFinite(dpr) && dpr > 0 ? dpr : 1, MAX_PIXEL_RATIO);
}

// ---------- stage ----------

interface Anim {
  t0: number;
  fromY: number;
  toY: number;
  fromI: number;
  toI: number;
}

export function createStage(canvas: HTMLCanvasElement, opts: StageOptions): StageHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: opts.transparent === true, powerPreference: 'low-power' });
  renderer.setPixelRatio(clampPixelRatio(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  // Instruments are static except for press animation, so the map is refreshed on demand (Req 17.11).
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.setClearColor(BACKGROUND_COLOR, opts.transparent ? 0 : 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.1, 50);
  camera.position.set(0, 4.2, 5.5);
  camera.lookAt(0, 0.3, 0);
  scene.fog = new Fog(BACKGROUND_COLOR, 10, 30);

  const { sun, hemi } = buildLights();
  scene.add(sun, hemi);

  // Stage_Platform: a thin box sized from the instruments' footprint (Req 17.3).
  const platformMat = new MeshStandardMaterial({ color: 0x0d0a18, roughness: 1 });
  if (opts.transparent) {
    platformMat.transparent = true;
    platformMat.opacity = 0.7;
  }
  const platform = new Mesh(new BoxGeometry(1, 1, 1), platformMat);
  platform.receiveShadow = true;
  platform.visible = false;
  scene.add(platform);
  /** Extra platform depth behind the instruments; raised while dancers are on. */
  let backExtent = 0;

  const root = new Group();
  scene.add(root);

  // Invisible hit proxies, one per playable mesh, sized by hitAreaPx (Req 17.5).
  const proxyGroup = new Group();
  scene.add(proxyGroup);
  const proxyGeo = new BoxGeometry(1, 1, 1);
  const proxyMat = new MeshBasicMaterial({ visible: false });
  let proxies: Mesh[] = [];

  // Hit effects (Req 17.8 to 17.10).
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkCol = new Float32Array(MAX_SPARKS * 3);
  const sparkGeo = new BufferGeometry();
  sparkGeo.setAttribute('position', new BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new BufferAttribute(sparkCol, 3));
  sparkGeo.setDrawRange(0, 0);
  const sparkMat = new PointsMaterial({
    size: 0.07,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const sparkPoints = new Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.visible = false;
  scene.add(sparkPoints);
  let sparks: Spark[] = [];
  let sparkSeed = 1;
  const tmpColor = new Color();

  const rippleGeo = new RingGeometry(0.16, 0.2, 32);
  rippleGeo.rotateX(-Math.PI / 2);
  const ripples = Array.from({ length: RIPPLE_POOL }, () => {
    const mat = new MeshBasicMaterial({
      color: 0xb69cff,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    });
    const mesh = new Mesh(rippleGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat, age: 0, active: false };
  });

  // Beat_Light: one non-shadow PointLight; holds at BEAT_BASE unless a pulse runs.
  const beatLight = new PointLight(0xb69cff, BEAT_BASE, 0, 1);
  beatLight.castShadow = false;
  beatLight.position.set(0, 2, 1.5);
  scene.add(beatLight);
  // Idle until a groove source feeds the Stage; beatPulse then returns 0.
  const beat = { bpm: 0, energy: 0, idle: true };
  let grooveSource: (() => GrooveSample) | null = null;
  let batterySaver = false;
  let reducedProp = false;
  let slow = false; // once slow, stay at 30 fps (Req 15.18)
  let quiet = true;
  let slowSum = 0;
  let slowCount = 0;
  let lastRenderT: number | null = null;
  let fadeTimer: ReturnType<typeof setTimeout> | undefined;

  // Dancers (Requirement 15). Everything below stays inert until a mode other than `off` is set.
  let dancerSettings: { mode: DancerMode; who: DancerWho } = { mode: 'off', who: 'both' };
  let dancers: DancersHandle | null = null;
  let dancerLoad: Promise<void> | null = null;
  let dancerFailed = false;
  let dancerKey = '';
  let dancerBuilt = false;

  let presentation: PresentationConfig = {
    mode: 'animated',
    animation: true,
    glowPulse: true,
    feedback: 'glow',
  };
  let lastGroups: { pickerId: PickerId; targets: Target[] }[] = [];
  const byTarget = new Map<string, Mesh[]>();
  const anims = new Map<Mesh, Anim>();
  const restY = new Map<Mesh, number>();
  let width = 1;
  let height = 1;
  let rafId = 0;
  let disposed = false;
  let contextLost = false;

  const raycaster = new Raycaster();
  const ndc = new Vector2();

  function render(): void {
    if (disposed || contextLost) return;
    renderer.render(scene, camera);
  }

  const reduced = (): boolean => reducedProp || !presentation.animation;
  let lastTick: number | null = null;

  function writeSparks(): void {
    const n = sparks.length;
    for (let i = 0; i < n; i++) {
      const s = sparks[i];
      sparkPos[i * 3] = s.x;
      sparkPos[i * 3 + 1] = s.y;
      sparkPos[i * 3 + 2] = s.z;
      tmpColor.setHSL(s.hue / 360, 1, 0.6);
      const a = sparkAlpha(s.ageMs); // additive blending: fade by darkening
      sparkCol[i * 3] = tmpColor.r * a;
      sparkCol[i * 3 + 1] = tmpColor.g * a;
      sparkCol[i * 3 + 2] = tmpColor.b * a;
    }
    sparkGeo.setDrawRange(0, n);
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
    sparkPoints.visible = n > 0;
  }

  function stepEffects(now: number): boolean {
    const dt = lastTick === null ? 0 : Math.min(MAX_STEP_MS, Math.max(0, now - lastTick));
    lastTick = now;
    if (sparks.length) {
      sparks = stepSparks(sparks, dt);
      writeSparks();
    }
    let rippleActive = false;
    for (const r of ripples) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= RIPPLE_MS_TOTAL) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const f = rippleFrame(r.age);
      r.mesh.scale.setScalar(f.scale);
      r.mat.opacity = f.alpha;
      rippleActive = true;
    }
    const pulse = beatPulse(now, beat.bpm, beat.energy, beat.idle, reduced());
    beatLight.intensity = reduced() ? BEAT_BASE : beatLightIntensity(pulse);
    return sparks.length > 0 || rippleActive || pulse > 0;
  }

  /** Tracks the 60-frame average while the cap is 60; once slow, stays slow. */
  function sampleFrameTime(now: number, cap: number): void {
    if (slow || cap !== 60 || lastRenderT === null) return;
    const gap = now - lastRenderT;
    if (gap <= 0 || gap > MAX_SAMPLE_GAP_MS) return;
    slowSum += gap;
    if (++slowCount >= SLOW_SAMPLE_FRAMES) {
      slow = isSlow(slowSum / slowCount);
      slowSum = 0;
      slowCount = 0;
    }
  }

  function readGroove(): GrooveSample {
    if (!grooveSource) return IDLE_SAMPLE;
    try {
      return grooveSource();
    } catch {
      return IDLE_SAMPLE;
    }
  }

  function frame(now: number): void {
    rafId = 0;
    if (disposed || contextLost) return;
    const cap = frameCapFor(batterySaver, slow, quiet);
    if (!shouldRenderFrame(now, lastRenderT, cap)) {
      rafId = requestAnimationFrame(frame); // between capped frames; the loop was already needed
      return;
    }
    sampleFrameTime(now, cap);
    const dtMs = lastRenderT === null ? 0 : Math.min(MAX_STEP_MS, now - lastRenderT);
    lastRenderT = now;

    let pending = false;
    if (anims.size > 0) renderer.shadowMap.needsUpdate = true;
    for (const [mesh, a] of anims) {
      const k = Math.min(1, (now - a.t0) / PRESS_MS);
      mesh.position.y = a.fromY + (a.toY - a.fromY) * k;
      (mesh.material as MeshStandardMaterial).emissiveIntensity = a.fromI + (a.toI - a.fromI) * k;
      if (k >= 1) anims.delete(mesh);
      else pending = true;
    }
    const sample = readGroove();
    beat.bpm = sample.groove.bpm;
    beat.energy = sample.groove.energy;
    beat.idle = sample.groove.idle;
    quiet = sample.groove.idle || sample.groove.energy < QUIET_ENERGY;
    if (dancers && dancerBuilt && !dancerFailed) {
      try {
        dancers.update(dtMs, sample.groove, sample.msSinceHit, reduced());
        // Reduced motion renders on hits only, so the loop does not run for the dancers.
        if (!reduced() && dancers.isVisible()) pending = true;
      } catch {
        failDancers();
      }
    }
    if (stepEffects(now)) pending = true;
    render();
    if (pending) rafId = requestAnimationFrame(frame);
    else {
      lastTick = null;
      lastRenderT = null;
    }
  }

  function emitHit(targetId: string): void {
    if (reduced()) return; // Req 17.9: nothing spawns under reduced motion
    const meshes = byTarget.get(targetId);
    if (!meshes) return;
    const box = new Box3();
    for (const m of meshes) box.expandByObject(m);
    if (box.isEmpty()) return;
    const c = box.getCenter(new Vector3());
    sparks = spawnSparks(sparks, [c.x, box.max.y + 0.05, c.z], SPARKS_PER_HIT, sparkSeed++, false);
    writeSparks();
    let ring = ripples.find((r) => !r.active);
    if (!ring) ring = ripples.reduce((a, b) => (b.age > a.age ? b : a));
    ring.active = true;
    ring.age = 0;
    ring.mesh.position.set(c.x, 0.02, c.z);
    ring.mesh.scale.setScalar(1);
    ring.mat.opacity = 1;
    ring.mesh.visible = true;
  }

  function requestRender(): void {
    if (disposed || rafId) return;
    rafId = requestAnimationFrame(frame);
  }

  function disposeGroup(g: Object3D): void {
    g.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mt of mats) mt.dispose(); // cached textures are freed in dispose()
    });
  }

  function clearInstruments(): void {
    for (const child of [...root.children]) {
      root.remove(child);
      disposeGroup(child);
    }
    proxyGroup.clear();
    proxies = [];
    byTarget.clear();
    anims.clear();
    restY.clear();
  }

  let cameraFrame: CameraFrame | null = null;

  // ----- dancers -----

  const dancersWanted = (): boolean => dancerSettings.mode !== 'off' && !dancerFailed;

  /** Half-width of the frustum at the first dancer row, and the back edge of the instruments. */
  function dancerArea(frontZ: number): { halfWidth: number; frontZ: number } | null {
    if (!cameraFrame) return null;
    camera.updateMatrixWorld(true);
    const v = new Vector3(0, 0, frontZ - BACK_GAP).applyMatrix4(camera.matrixWorldInverse);
    const depth = Math.max(0.01, -v.z);
    return { halfWidth: frustumHalfWidthAt(cameraFrame, camera.aspect, CAMERA_FOV_DEG, depth), frontZ };
  }

  function failDancers(): void {
    if (dancerFailed) return;
    dancerFailed = true;
    if (dancers) {
      scene.remove(dancers.group);
      try {
        dancers.dispose();
      } catch {
        /* the instruments stay playable */
      }
      dancers = null;
    }
    dancerBuilt = false;
    backExtent = 0;
    try {
      opts.onDancerFail?.();
    } catch {
      /* ignore */
    }
    if (!disposed) {
      refit();
      requestRender();
    }
  }

  /** Rebuilds the dancer rigs when the settings or the placement area changed. */
  function applyDancers(frontZ: number | null): void {
    if (!dancers || dancerFailed) return;
    try {
      if (dancerSettings.mode === 'off') {
        if (dancerBuilt) dancers.setSettings(dancerSettings, { halfWidth: 1, frontZ: 0 });
        dancerBuilt = false;
        dancerKey = '';
        return;
      }
      const area = frontZ === null ? null : dancerArea(frontZ);
      if (!area) return;
      const key = `${dancerSettings.mode}|${dancerSettings.who}|${area.halfWidth.toFixed(2)}|${area.frontZ.toFixed(2)}`;
      if (key === dancerKey) return;
      dancerKey = key;
      dancers.setSettings(dancerSettings, area);
      dancerBuilt = true;
    } catch {
      failDancers();
    }
  }

  function ensureDancers(): void {
    if (dancers || dancerLoad || dancerFailed || disposed || dancerSettings.mode === 'off') return;
    dancerLoad = (async () => {
      const data = await import('../../../data/dancers.json');
      const table = data.default as { clips: { out: string; role: ClipInfo['role']; intensity: number }[]; characterHeight?: number };
      const clips: ClipInfo[] = table.clips.map((c) => ({ name: c.out, role: c.role, intensity: c.intensity }));
      const assets = await loadDancerAssets(import.meta.env.BASE_URL);
      if (disposed || dancerFailed) return;
      dancers = createDancers(assets, clips, { characterHeight: table.characterHeight });
      scene.add(dancers.group);
      refit(); // sizes the platform and places the dancers
      requestRender();
    })().catch(() => {
      dancerLoad = null;
      failDancers();
    });
  }

  function applyAspect(): void {
    camera.aspect = width / height;
    camera.fov = CAMERA_FOV_DEG;
    camera.updateProjectionMatrix();
  }

  /** Frames the camera on the instruments' box, updates platform, fog, light and hit proxies. */
  function refit(): void {
    applyAspect();
    root.updateMatrixWorld(true);
    const bb = new Box3().setFromObject(root);
    const empty = bb.isEmpty();
    const box = empty
      ? undefined
      : {
          min: [bb.min.x, bb.min.y, bb.min.z] as const,
          max: [bb.max.x, bb.max.y, bb.max.z] as const,
        };
    cameraFrame = fitCameraToBox(
      box ?? { min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] },
      camera.aspect,
      CAMERA_FOV_DEG,
    );
    camera.position.set(...cameraFrame.position);
    camera.lookAt(...cameraFrame.target);
    camera.updateMatrixWorld(true);
    if (scene.fog instanceof Fog) {
      scene.fog.near = cameraFrame.distance * 1.8;
      scene.fog.far = cameraFrame.distance * 5;
    }
    const area = dancersWanted() && box ? dancerArea(bb.min.z) : null;
    backExtent = 0;
    if (area) {
      const slots = placeDancers(dancerSettings, area);
      if (slots.length) backExtent = Math.max(0, bb.min.z - Math.min(...slots.map((s) => s.z)) + DANCER_RADIUS);
    }
    if (box) {
      const p = platformFor(box, 0.25, backExtent);
      platform.scale.set(p.max[0] - p.min[0], p.max[1] - p.min[1], p.max[2] - p.min[2]);
      platform.position.set((p.min[0] + p.max[0]) / 2, (p.min[1] + p.max[1]) / 2, (p.min[2] + p.max[2]) / 2);
      platform.visible = true;
      beatLight.position.set((bb.min.x + bb.max.x) / 2, 2, bb.max.z + 1.2);
    } else {
      platform.visible = false;
    }
    applyDancers(area ? area.frontZ : null);
    renderer.shadowMap.needsUpdate = true;
    rebuildProxies();
  }

  function rebuildProxies(): void {
    proxyGroup.clear();
    proxies = [];
    const cf = cameraFrame;
    if (!cf || byTarget.size === 0) return;
    const items: { mesh: Mesh; centre: Vector3; size: Vector3; depth: number; sx: number; sy: number }[] = [];
    const bx = new Box3();
    for (const meshes of byTarget.values()) {
      for (const mesh of meshes) {
        bx.setFromObject(mesh);
        const centre = bx.getCenter(new Vector3());
        const size = bx.getSize(new Vector3());
        const v = centre.clone().applyMatrix4(camera.matrixWorldInverse);
        const depth = Math.max(0.01, -v.z);
        const p = centre.clone().project(camera);
        items.push({ mesh, centre, size, depth, sx: ((p.x + 1) / 2) * width, sy: ((1 - p.y) / 2) * height });
      }
    }
    for (const it of items) {
      const unitsPerPx = (2 * frustumHalfWidthAt(cf, camera.aspect, CAMERA_FOV_DEG, it.depth)) / width;
      let pitch = Infinity;
      for (const o of items) {
        if (o === it) continue;
        const d = Math.hypot(o.sx - it.sx, o.sy - it.sy);
        if (d > 1 && d < pitch) pitch = d;
      }
      const hitPx = hitAreaPx(it.size.x / unitsPerPx, pitch);
      const w = hitPx * unitsPerPx;
      const proxy = new Mesh(proxyGeo, proxyMat);
      proxy.scale.set(w, Math.max(it.size.y, 0.1), Math.max(it.size.z, w));
      proxy.position.copy(it.centre);
      proxy.userData.targetId = it.mesh.userData.targetId;
      proxyGroup.add(proxy);
      proxies.push(proxy);
    }
    proxyGroup.updateMatrixWorld(true);
  }

  function setInstruments(groups: { pickerId: PickerId; targets: Target[] }[]): void {
    lastGroups = groups;
    clearInstruments();
    const built: Group[] = [];
    for (const g of groups) {
      const b = buildInstrument(g.pickerId, g.targets);
      if (b) built.push(b);
    }
    const slots = layoutSlots(Math.max(1, built.length));
    built.forEach((b, i) => {
      const s = slots[i];
      b.position.set(s.x, 0, s.z);
      b.scale.setScalar(s.scale);
      root.add(b);
    });
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const id = o.userData?.targetId;
      if (typeof id !== 'string' || !(o as Mesh).isMesh) return;
      const mesh = o as Mesh;
      restY.set(mesh, mesh.position.y);
      const list = byTarget.get(id);
      if (list) list.push(mesh);
      else byTarget.set(id, [mesh]);
    });
    refit();
    requestRender();
  }

  function flash(targetId: string, on: boolean): void {
    const meshes = byTarget.get(targetId);
    if (!meshes) return;
    if (on) {
      emitHit(targetId);
      renderer.shadowMap.needsUpdate = true;
      // Reduced motion has no loop: one render for the hit, one when the dancers have faded out.
      if (reduced() && dancers?.isVisible()) {
        clearTimeout(fadeTimer);
        fadeTimer = setTimeout(() => {
          fadeTimer = undefined;
          requestRender();
        }, FADE_START_MS + FADE_MS);
      }
    }
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    for (const mesh of meshes) {
      const m = mesh.material as MeshStandardMaterial;
      const base = restY.get(mesh) ?? mesh.position.y;
      if (presentation.animation) {
        anims.set(mesh, {
          t0: now,
          fromY: mesh.position.y,
          toY: on ? base - PRESS_DEPTH : base,
          fromI: m.emissiveIntensity,
          toI: on ? FLASH_INTENSITY : EMISSIVE_REST,
        });
        m.emissive.setHex(EMISSIVE_COLOR);
      } else {
        // Static presentation: emissive colour change only, no movement, a single render.
        anims.delete(mesh);
        mesh.position.y = base;
        m.emissive.setHex(on ? FLASH_COLOR_STATIC : EMISSIVE_COLOR);
        m.emissiveIntensity = on ? 0.6 : EMISSIVE_REST;
      }
    }
    requestRender();
  }

  function setPresentation(p: PresentationConfig): void {
    presentation = p;
    if (!p.animation) {
      anims.clear();
      for (const [mesh, y] of restY) mesh.position.y = y;
    }
    requestRender();
  }

  function setDancers(s: { mode: DancerMode; who: DancerWho }): void {
    dancerSettings = { mode: s.mode, who: s.who };
    if (dancerSettings.mode === 'off') applyDancers(null);
    else ensureDancers();
    if (dancers) refit();
    else if (dancerSettings.mode === 'off') refit(); // drops the extra platform depth
    requestRender();
  }

  function setGrooveSource(fn: (() => GrooveSample) | null): void {
    grooveSource = fn;
    requestRender();
  }

  function setBatterySaver(on: boolean): void {
    batterySaver = on;
    requestRender();
  }

  function setReducedMotion(on: boolean): void {
    reducedProp = on;
    if (on) {
      anims.clear();
      for (const [mesh, y] of restY) mesh.position.y = y;
    }
    requestRender();
  }

  function resize(w: number, h: number): void {
    width = Math.max(1, Math.floor(w));
    height = Math.max(1, Math.floor(h));
    renderer.setSize(width, height, false);
    refit();
    requestRender();
  }

  function labelPositions(): { targetId: string; x: number; y: number }[] {
    const out: { targetId: string; x: number; y: number }[] = [];
    camera.updateMatrixWorld();
    root.updateMatrixWorld(true);
    const box = new Box3();
    const v = new Vector3();
    for (const [targetId, meshes] of byTarget) {
      box.makeEmpty();
      for (const m of meshes) box.expandByObject(m);
      if (box.isEmpty()) continue;
      box.getCenter(v);
      v.y = box.max.y + 0.08; // top-centre, nudged above the Target
      v.project(camera);
      out.push({ targetId, x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height });
    }
    return out;
  }

  // ----- picking -----
  const router = createPointerRouter({ ...opts, flash });

  function hitsFor(e: PointerEvent): HitLike[] {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return [];
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects(proxies, false);
  }

  const onDown = (e: PointerEvent) => {
    e.preventDefault();
    router.down(e.pointerId, hitsFor(e));
  };
  const onUp = (e: PointerEvent) => {
    router.up(e.pointerId);
  };

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const onLost = (e: Event) => {
    e.preventDefault(); // allows the browser to restore the context
    contextLost = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    router.releaseAll();
  };
  const onRestored = () => {
    contextLost = false;
    setInstruments(lastGroups);
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  applyAspect();

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    clearTimeout(fadeTimer);
    fadeTimer = undefined;
    if (dancers) {
      scene.remove(dancers.group);
      dancers.dispose();
      dancers = null;
    }
    clearInstruments();
    platform.geometry.dispose();
    platformMat.dispose();
    proxyGeo.dispose();
    proxyMat.dispose();
    sparkGeo.dispose();
    sparkMat.dispose();
    rippleGeo.dispose();
    for (const r of ripples) r.mat.dispose();
    sun.shadow.map?.dispose();
    disposeTextures();
    renderer.dispose();
  }

  return {
    setInstruments,
    flash,
    setPresentation,
    resize,
    labelPositions,
    setDancers,
    setGrooveSource,
    setBatterySaver,
    setReducedMotion,
    dispose,
  };
}
