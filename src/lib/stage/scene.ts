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
  Plane,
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
import { DANCER_RADIUS, DANCER_SEPARATION, createDancers, loadDancerAssets, placeDancers } from './dancers';
import type { ClipInfo, DancersHandle } from './dancers';
import { FADE_MS, FADE_START_MS } from '../dancer';
import type { Groove } from '../groove';
import type { Target } from '../instruments';
import type { PresentationConfig } from '../motion';
import type { PickerId } from '../picker';
import type { DancerMode, DancerWho } from '../settings';
import { buildInstrument } from './builders';
import { EMISSIVE_COLOR, EMISSIVE_REST } from './builders/common';
import { CAMERA_FOV_DEG, dancerExtentPoints, dancerGapForAspect, fitCameraToBox, fitCameraToPoints, frustumHalfWidthAt, hitAreaPx, platformFor } from './frame';
import type { CameraFrame, V3 } from './frame';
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
import {
  DEFAULT_LAYOUT,
  DEFAULT_VIEW,
  ROTATE_STEP,
  applyTwist,
  clampToPlatform,
  footprintHalf,
  gestureDelta,
  nextSelection,
  normaliseDeg,
  orbitClamp,
  orbitPosition,
  resolvePlacements,
  settle,
  snapRotation,
} from './arrange';
import type { CameraView, Layout, Placement, Pt } from './arrange';
import { detailOf, pixelRatioFor, qualityFor, shouldFallBack, type Quality, type QualityInput } from './quality';
import { DANCER_LIMIT } from './arrange';
import { dialEffect, isDisabledFor, ZOOM_STEP_FACTOR, type DialAction } from './dial';
import { zoomToReach } from './small-screen';
export interface ScreenRect { x: number; y: number; w: number; h: number }
import { STRING_VIB_MS } from './builders/adungu-spec';
import { disposeTextures } from './textures';

// three.js Stage (Requirement 14). Named imports only; no loaders, no three/examples, no asset files.

export interface StageOptions {
  onPlay(id: string): void;
  onRelease(id: string): void;
  /** Transparent canvas so the Ghost_Dancer behind shows through. */
  transparent?: boolean;
  /** Device facts for the quality profile. The Stage steps the level down by itself when frames are slow. */
  quality?: QualityInput;
  /** Called once when the lowest 3D level is still too slow; the app then switches to the 2D view. */
  onTooSlow?(): void;
  /** Called once when the dancers cannot be loaded or built; the instruments keep working. */
  onDancerFail?(): void;
  /** Called after the camera frame changed (instruments or dancers moved or loaded), so overlays can follow. */
  onRefit?(): void;
  /** Called after a committed move, rotation, orbit, zoom or reset (Requirement 22). */
  onLayoutChange?(layout: Layout): void;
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
  /** Screen rect (CSS px) of every Target, and of the selected item (or null). */
  labelRects(): { targets: { targetId: string; rect: ScreenRect }[]; selected: ScreenRect | null };
  /** One Arrange_Dial action, through the same paths as the keyboard. No-op when disabled for the selection. */
  applyDialAction(action: DialAction): void;
  /** Ring drag: live rotation (commit false), then snap and commit (commit true). Ignored for a dancer. */
  rotateBy(deltaDeg: number, opts?: { commit?: boolean }): void;
  /** Zooms in so the smallest Target reaches 44 px if the zoom range allows. Returns true when reached. */
  zoomAssist(): boolean;
  /** New device facts (battery saver, Save-Data, tier). Applies pixel ratio, shadows and dancer detail. */
  setQuality(input: QualityInput): void;
  /** Dancer settings. Assets load lazily, and only while mode is not off. */
  setDancers(s: { mode: DancerMode; who: DancerWho }): void;
  /** Read each rendered frame; feeds the dancers and the Beat_Light. */
  setGrooveSource(fn: (() => GrooveSample) | null): void;
  setBatterySaver(on: boolean): void;
  /** Adds to the reduction that presentation.animation === false already gives. */
  setReducedMotion(on: boolean): void;
  /** On: the PointerRouter is skipped, held Targets are released and the selection ring shows. */
  setArrangeMode(on: boolean): void;
  /** Applies saved placements and camera view. Does not call onLayoutChange. */
  setLayout(layout: Layout): void;
  /** Default slots, rotation 0, DEFAULT_VIEW. Calls onLayoutChange. */
  resetLayout(): void;
  rotateSelected(deltaDeg: number): void;
  moveSelected(dx: number, dz: number): void;
  selectNext(dir: 1 | -1): PickerId | 'leave';
  /** Selected instrument id, or a dancer key (sex-rank) when a dancer is selected. */
  selected(): string | null;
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
  // Covers the instruments at z = 0 and the dancer line 5 to 7 m behind (1 unit = 1 m).
  cam.left = -7;
  cam.right = 7;
  cam.top = 7;
  cam.bottom = -7;
  cam.near = 1;
  cam.far = 22;
  const hemi = new HemisphereLight(0x6a5acd, 0x120b1f, 0.7);
  return { sun, hemi };
}

const SPARKS_PER_HIT = 10;
const RIPPLE_POOL = 6;
const RIPPLE_MS_TOTAL = 450; // matches fx RIPPLE_MS
const MAX_STEP_MS = 50;
/** Invisible touch colliders are at least this many CSS px on screen (about 48 dp), apart from the visible mesh. */
const TOUCH_PAD_PX = 48;
const FOCUS_MS = 380;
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
  let qIn: QualityInput = opts.quality ?? { tier: 'high', dpr: typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, saver: false, slow: false };
  let q: Quality = qualityFor(qIn);
  renderer.setPixelRatio(clampPixelRatio(pixelRatioFor(q, 400, 700, qIn.dpr)));
  renderer.shadowMap.enabled = q.shadows;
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

  // Arrange mode state (Requirement 22).
  let layout: Layout = { items: {}, camera: { ...DEFAULT_VIEW } };
  let view: CameraView = { ...DEFAULT_VIEW };
  let focusTween: { from: number; to: number; t0: number } | null = null;
  let ids: PickerId[] = [];
  const groupById = new Map<PickerId, Group>();
  let placements: Placement[] = [];
  let selectedId: PickerId | null = null;
  let selectedDancer: string | null = null;
  let arranging = false;
  const vibrations = new Map<Mesh, { t0: number }>();
  const floor = new Plane(new Vector3(0, 1, 0), 0);
  const ringGeo = new RingGeometry(0.93, 1, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new MeshBasicMaterial({ color: 0xb69cff, transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide });
  const ring = new Mesh(ringGeo, ringMat);
  ring.visible = false;
  ring.position.y = 0.03;
  scene.add(ring);
  // Faint footprint under every movable item while arranging, so the draggable things are visible.
  const markMat = new MeshBasicMaterial({ color: 0xb69cff, transparent: true, opacity: 0.3, depthWrite: false, side: DoubleSide });
  const markers: Mesh[] = [];

  const raycaster = new Raycaster();
  const ndc = new Vector2();

  function render(): void {
    if (disposed || contextLost) return;
    renderer.render(scene, camera);
    if (canvas.dataset && canvas.dataset.rendered !== 'true') canvas.dataset.rendered = 'true';
    fitCheck();
  }
  // Test hook for the screenshot script only (off unless a test sets globalThis.__omubalaFitCheck):
  // records the largest |NDC| reached by the real instrument and dancer meshes, so off-screen parts are caught.
  let fitCheckAt = 0;
  const fitBox = new Box3();
  const fitV = new Vector3();
  function fitCheck(): void {
    if (!(globalThis as { __omubalaFitCheck?: boolean }).__omubalaFitCheck || !canvas.dataset) return;
    const now = performance.now();
    if (now - fitCheckAt < 250) return;
    fitCheckAt = now;
    const parts: Object3D[] = [...root.children];
    if (dancers && dancers.group.visible) parts.push(...dancers.group.children);
    let mx = 0;
    let my = 0;
    for (const o of parts) {
      fitBox.setFromObject(o);
      if (fitBox.isEmpty()) continue;
      for (let i = 0; i < 8; i++) {
        fitV.set(i & 1 ? fitBox.max.x : fitBox.min.x, i & 2 ? fitBox.max.y : fitBox.min.y, i & 4 ? fitBox.max.z : fitBox.min.z).project(camera);
        mx = Math.max(mx, Math.abs(fitV.x));
        my = Math.max(my, Math.abs(fitV.y));
      }
    }
    // Share of the screen width and height the instruments cover (UX: are they big enough to play?).
    fitBox.setFromObject(root);
    let iw = 0;
    let ih = 0;
    if (!fitBox.isEmpty()) {
      let x0 = 1, x1 = -1, y0 = 1, y1 = -1;
      for (let i = 0; i < 8; i++) {
        fitV.set(i & 1 ? fitBox.max.x : fitBox.min.x, i & 2 ? fitBox.max.y : fitBox.min.y, i & 4 ? fitBox.max.z : fitBox.min.z).project(camera);
        x0 = Math.min(x0, fitV.x); x1 = Math.max(x1, fitV.x); y0 = Math.min(y0, fitV.y); y1 = Math.max(y1, fitV.y);
      }
      iw = (x1 - x0) / 2;
      ih = (y1 - y0) / 2;
    }
    const prev = canvas.dataset.fit ? (JSON.parse(canvas.dataset.fit) as { x: number; y: number }) : { x: 0, y: 0 };
    canvas.dataset.fit = JSON.stringify({ x: Math.max(prev.x, +mx.toFixed(3)), y: Math.max(prev.y, +my.toFixed(3)), iw: +iw.toFixed(2), ih: +ih.toFixed(2), n: root.children.length, d: dancers?.positions().length ?? 0 });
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

  // Last resort: if even the low level is too slow, ask the app to use the 2D view (once).
  let fbSum = 0;
  let fbCount = 0;
  let qChangedAt = typeof performance !== 'undefined' ? performance.now() : 0;
  let fellBack = false;
  function sampleFallback(now: number, cap: 30 | 60): void {
    if (fellBack || lastRenderT === null || q.level !== 'low') return;
    const gap = now - lastRenderT;
    if (gap <= 0 || gap > MAX_SAMPLE_GAP_MS) return; // only while the Stage is running continuously
    fbSum += gap;
    fbCount++;
    if (fbCount < 90) return;
    const avg = fbSum / fbCount;
    fbSum = 0;
    fbCount = 0;
    if (shouldFallBack({ level: q.level, avgFrameMs: avg, samples: 90, msSinceChange: now - qChangedAt, cap })) {
      fellBack = true;
      try {
        opts.onTooSlow?.();
      } catch {
        /* the app decides what to do */
      }
    }
  }

  /** Tracks the 60-frame average while the cap is 60; once slow, stays slow. */
  function sampleFrameTime(now: number, cap: number): void {
    if (slow || cap !== 60 || lastRenderT === null) return;
    const gap = now - lastRenderT;
    if (gap <= 0 || gap > MAX_SAMPLE_GAP_MS) return;
    slowSum += gap;
    if (++slowCount >= SLOW_SAMPLE_FRAMES) {
      const wasSlow = slow;
      slow = isSlow(slowSum / slowCount);
      if (slow && !wasSlow) applyQuality({ ...qIn, slow: true }); // step down once, and stay down
      slowSum = 0;
      slowCount = 0;
    }
  }

  /** Applies a quality profile: pixel ratio for the current canvas size, shadows and their map size, dancer detail. */
  function applyQuality(input: QualityInput): void {
    qIn = input;
    q = qualityFor(qIn);
    qChangedAt = typeof performance !== 'undefined' ? performance.now() : 0;
    fbSum = 0;
    fbCount = 0;
    renderer.setPixelRatio(clampPixelRatio(pixelRatioFor(q, width, height, qIn.dpr)));
    if (width > 1 && height > 1) renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = q.shadows;
    sun.castShadow = q.shadows;
    if (sun.shadow.mapSize.x !== q.shadowMapSize) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(q.shadowMapSize, q.shadowMapSize);
    }
    renderer.shadowMap.needsUpdate = true;
    if (dancers) {
      const before = JSON.stringify(dancers.detail());
      dancers.setDetail(detailOf(q));
      if (JSON.stringify(dancers.detail()) !== before) dancerKey = ''; // rebuild the rigs with the new detail
    }
    if (!disposed) {
      if (dancers) refit();
      requestRender();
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
    const cap: 30 | 60 = q.fpsCap === 30 ? 30 : frameCapFor(batterySaver, slow, quiet);
    if (!shouldRenderFrame(now, lastRenderT, cap)) {
      rafId = requestAnimationFrame(frame); // between capped frames; the loop was already needed
      return;
    }
    sampleFrameTime(now, cap);
    sampleFallback(now, cap);
    const dtMs = lastRenderT === null ? 0 : Math.min(MAX_STEP_MS, now - lastRenderT);
    lastRenderT = now;

    let pending = false;
    if (focusTween) {
      const k = Math.min(1, (now - focusTween.t0) / FOCUS_MS);
      const e = k * k * (3 - 2 * k);
      view = orbitClamp({ ...view, zoom: focusTween.from + (focusTween.to - focusTween.from) * e });
      updateCamera();
      if (k >= 1) {
        focusTween = null;
        rebuildProxies();
        commitView();
      } else pending = true;
    }
    if (anims.size > 0) renderer.shadowMap.needsUpdate = true;
    for (const [mesh, a] of anims) {
      const k = Math.min(1, (now - a.t0) / PRESS_MS);
      mesh.position.y = a.fromY + (a.toY - a.fromY) * k;
      (mesh.material as MeshStandardMaterial).emissiveIntensity = a.fromI + (a.toI - a.fromI) * k;
      if (k >= 1) anims.delete(mesh);
      else pending = true;
    }
    if (vibrations.size > 0) {
      renderer.shadowMap.needsUpdate = true;
      for (const [mesh, v] of vibrations) {
        if (v.t0 < 0) v.t0 = now;
        const age = now - v.t0;
        try {
          const fn = mesh.userData.vibrate as (ageMs: number, reduced: boolean) => void;
          fn(Math.min(age, STRING_VIB_MS), false);
          if (age >= STRING_VIB_MS) {
            fn(STRING_VIB_MS, false); // final rest call
            vibrations.delete(mesh);
          } else pending = true;
        } catch {
          vibrations.delete(mesh);
        }
      }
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
    sparks = spawnSparks(sparks, [c.x, box.max.y + 0.05, c.z], Math.max(2, Math.round(SPARKS_PER_HIT * q.sparkScale)), sparkSeed++, false);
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
    vibrations.clear();
    restY.clear();
    groupById.clear();
  }

  /** The 8 corners of a three.js box as plain points for the pure fit. */
  const boxCorners = (b: InstanceType<typeof Box3>): V3[] => {
    const out: V3[] = [];
    for (let i = 0; i < 8; i++) out.push([i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z]);
    return out;
  };
  let cameraFrame: CameraFrame | null = null;

  // ----- dancers -----

  const dancersWanted = (): boolean => dancerSettings.mode !== 'off' && !dancerFailed;

  /** Half-width of the frustum at the first dancer row, and the back edge of the instruments. */
  function dancerArea(frontZ: number): { halfWidth: number; frontZ: number; gap: number } | null {
    if (!cameraFrame) return null;
    camera.updateMatrixWorld(true);
    const gap = dancerGapForAspect(camera.aspect);
    const v = new Vector3(0, 0, frontZ - gap).applyMatrix4(camera.matrixWorldInverse);
    const depth = Math.max(0.01, -v.z);
    return { halfWidth: frustumHalfWidthAt(cameraFrame, camera.aspect, CAMERA_FOV_DEG, depth), frontZ, gap };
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
      const key = `${dancerSettings.mode}|${dancerSettings.who}|${area.halfWidth.toFixed(2)}|${area.frontZ.toFixed(2)}|${area.gap.toFixed(2)}`;
      if (key === dancerKey) return;
      dancerKey = key;
      dancers.setSettings(dancerSettings, area);
      dancerBuilt = true;
      if (canvas.dataset) canvas.dataset.dancers = 'ready';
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
      dancers = createDancers(assets, clips, { characterHeight: table.characterHeight, detail: detailOf(q) });
      scene.add(dancers.group);
      dancers.setOverrides(layout.dancers ?? {});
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

  /** Places the camera on the orbit sphere around the current frame. No refit. */
  function updateCamera(): void {
    if (!cameraFrame) return;
    camera.position.set(...orbitPosition(cameraFrame, view));
    camera.lookAt(...cameraFrame.target);
    camera.updateMatrixWorld(true);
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
      view.pitch,
    );
    updateCamera();
    if (scene.fog instanceof Fog) {
      scene.fog.near = cameraFrame.distance * 1.8;
      scene.fog.far = cameraFrame.distance * 5;
    }
    const area = dancersWanted() && box ? dancerArea(bb.min.z) : null;
    backExtent = 0;
    if (area) {
      const slots = placeDancers(dancerSettings, area, area.gap);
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
    // Dancers are part of the picture: widen the frame so they fit on every screen shape.
    if (box && dancers && dancerBuilt && !dancerFailed && dancerSettings.mode !== 'off') {
      // Homes (slot positions, incl. Arrange moves), not the live wandering positions:
      // the extent already adds WALK_RADIUS around each home.
      const homes: V3[] = dancers.positions().map((p): V3 => [p.x, 0, p.z]);
      if (homes.length) {
        // One closed-form fit over every instrument corner and every dancer's floor and head extent.
        const points: V3[] = [...boxCorners(bb), ...dancerExtentPoints(homes)];
        cameraFrame = fitCameraToPoints(points, camera.aspect, CAMERA_FOV_DEG, view.pitch);
        updateCamera();
        if (scene.fog instanceof Fog) {
          // Fog starts past the dancer line so the dancers stay readable.
          const d = cameraFrame.distance;
          const back = d + Math.max(0, bb.max.z - Math.min(...homes.map((h) => h[2])));
          scene.fog.near = Math.max(d * 1.8, back + 1);
          scene.fog.far = Math.max(d * 5, back + 8);
        }
      }
    }    renderer.shadowMap.needsUpdate = true;
    rebuildProxies();
    updateRing();
  try {
    opts.onRefit?.();
  } catch {
    /* overlay errors must not break the Stage */
  }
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
      const hitPx = hitAreaPx(it.size.x / unitsPerPx, pitch, TOUCH_PAD_PX);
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
    ids = [];
    for (const g of groups) {
      const b = buildInstrument(g.pickerId, g.targets);
      if (!b) continue;
      b.userData.pickerId = g.pickerId;
      ids.push(g.pickerId);
      groupById.set(g.pickerId, b);
      root.add(b);
    }
    if (selectedId !== null && !ids.includes(selectedId)) selectedId = null;
    placements = resolvePlacements(ids, layout, width / height);
    applyPlacements();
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
      if (!reduced()) {
        for (const mesh of meshes) {
          if (typeof mesh.userData.vibrate === 'function') vibrations.set(mesh, { t0: -1 });
        }
      }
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
      restVibrations();
      for (const [mesh, y] of restY) mesh.position.y = y;
    }
    requestRender();
  }

  function resize(w: number, h: number): void {
    width = Math.max(1, Math.floor(w));
    height = Math.max(1, Math.floor(h));
    renderer.setPixelRatio(clampPixelRatio(pixelRatioFor(q, width, height, qIn.dpr))); // follows rotation and window size
    renderer.setSize(width, height, false);
    placements = resolvePlacements(ids, layout, width / height); // saved entries stay, defaults follow the aspect
    applyPlacements();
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

  /** Projects a world box to a CSS-px screen rect. */
  function boxRect(b: Box3): ScreenRect | null {
    if (b.isEmpty()) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const v = new Vector3();
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
      const sx = ((v.x + 1) / 2) * width;
      const sy = ((1 - v.y) / 2) * height;
      x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
    }
    return Number.isFinite(x0 + y0 + x1 + y1) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }

  function labelRects(): { targets: { targetId: string; rect: ScreenRect }[]; selected: ScreenRect | null } {
    camera.updateMatrixWorld();
    root.updateMatrixWorld(true);
    const box = new Box3();
    const targets: { targetId: string; rect: ScreenRect }[] = [];
    for (const [targetId, meshes] of byTarget) {
      box.makeEmpty();
      for (const m of meshes) box.expandByObject(m);
      const r = boxRect(box);
      if (r) targets.push({ targetId, rect: r });
    }
    let selected: ScreenRect | null = null;
    if (selectedDancer && dancers) {
      const p = dancers.positionOf(selectedDancer);
      if (p) selected = boxRect(new Box3(new Vector3(p.x - 0.35, 0, p.z - 0.35), new Vector3(p.x + 0.35, 1.6, p.z + 0.35)));
    } else if (selectedId) {
      const g = groupById.get(selectedId);
      if (g) selected = boxRect(new Box3().setFromObject(g));
    }
    return { targets, selected };
  }

  function setView(next: CameraView): void {
    view = orbitClamp(next);
    updateCamera();
    requestRender();
    commitView();
  }

  function applyDialAction(action: DialAction): void {
    if (isDisabledFor(action, !!selectedDancer)) return;
    const e = dialEffect(action);
    if (e.move) moveSelected(e.move.dx, e.move.dz);
    else if (e.rotate) rotateSelected(e.rotate.deg);
    else if (e.zoom) setView({ ...view, zoom: e.zoom.dir > 0 ? view.zoom / ZOOM_STEP_FACTOR : view.zoom * ZOOM_STEP_FACTOR });
    else if (e.orbit) setView({ ...view, yaw: view.yaw + e.orbit.dYaw, pitch: view.pitch + e.orbit.dPitch });
    else if (e.cycle) selectNext(e.cycle.dir);
    else if (e.reset) resetLayout();
  }

  function rotateBy(deltaDeg: number, opts: { commit?: boolean } = {}): void {
    if (selectedDancer) return;
    const i = selectedIndex();
    if (i < 0 || !Number.isFinite(deltaDeg)) return;
    const p = placements[i];
    if (opts.commit) {
      const rotY = normaliseDeg(snapRotation(p.rotY + deltaDeg, ROTATE_STEP));
      if (tryPlace(i, { ...p, rotY })) commitPlacements();
    } else {
      tryPlace(i, { ...p, rotY: normaliseDeg(p.rotY + deltaDeg) });
    }
  }

  /** Smoothly zooms in so the smallest Target of the chosen instruments is a comfortable tap size. */
  function focusActive(): void {
    const { targets } = labelRects();
    if (!targets.length) return;
    const min = Math.min(...targets.map((t) => Math.min(t.rect.w, t.rect.h)));
    const r = zoomToReach(min, view.zoom);
    if (Math.abs(r.zoom - view.zoom) < 0.01) return;
    if (reduced()) {
      setView({ ...view, zoom: r.zoom });
      return;
    }
    focusTween = { from: view.zoom, to: r.zoom, t0: performance.now() };
    requestRender();
  }
  function zoomAssist(): boolean {
    const { targets } = labelRects();
    if (!targets.length) return true;
    const min = Math.min(...targets.map((t) => Math.min(t.rect.w, t.rect.h)));
    const r = zoomToReach(min, view.zoom);
    if (r.zoom !== view.zoom) setView({ ...view, zoom: r.zoom });
    return r.reachable;
  }

  // ----- arrange mode (Requirement 22) -----

  function restVibrations(): void {
    for (const mesh of vibrations.keys()) {
      try {
        (mesh.userData.vibrate as (a: number, r: boolean) => void)(0, true);
      } catch {
        /* ignore */
      }
    }
    vibrations.clear();
  }

  function applyPlacements(): void {
    ids.forEach((id, i) => {
      const g = groupById.get(id);
      const p = placements[i];
      if (!g || !p) return;
      g.position.set(p.x, 0, p.z);
      g.rotation.y = (p.rotY * Math.PI) / 180;
    });
    root.updateMatrixWorld(true);
    updateRing();
    renderer.shadowMap.needsUpdate = true;
  }

  function syncMarkers(): void {
    const spots: { x: number; z: number; hx: number; hz: number }[] = [];
    if (arranging) {
      for (const p of placements) {
        const { hx, hz } = footprintHalf(p.rotY);
        spots.push({ x: p.x, z: p.z, hx: hx * 1.05, hz: hz * 1.05 });
      }
      for (const d of dancers?.positions() ?? []) spots.push({ x: d.x, z: d.z, hx: 0.4, hz: 0.4 });
    }
    while (markers.length < spots.length) {
      const m = new Mesh(ringGeo, markMat);
      scene.add(m);
      markers.push(m);
    }
    markers.forEach((m, i) => {
      const s = spots[i];
      m.visible = !!s;
      if (s) {
        m.position.set(s.x, 0.02, s.z);
        m.scale.set(s.hx, 1, s.hz);
      }
    });
  }

  function updateRing(): void {
    syncMarkers();
    if (arranging && selectedDancer && dancers) {
      const d = dancers.positionOf(selectedDancer);
      if (d) {
        ring.position.set(d.x, 0.03, d.z);
        ring.scale.set(0.5, 1, 0.5);
        ring.visible = true;
        return;
      }
    }
    const i = selectedId === null ? -1 : ids.indexOf(selectedId);
    if (!arranging || i < 0 || !placements[i]) {
      ring.visible = false;
      return;
    }
    const p = placements[i];
    const { hx, hz } = footprintHalf(p.rotY);
    ring.position.set(p.x, 0.03, p.z);
    ring.scale.set(hx * 1.1, 1, hz * 1.1);
    ring.visible = true;
  }

  function currentLayout(): Layout {
    const items: Layout['items'] = { ...layout.items };
    ids.forEach((id, i) => {
      const p = placements[i];
      if (p) items[id] = { x: p.x, z: p.z, rotY: p.rotY };
    });
    const d = dancers?.overrides() ?? layout.dancers ?? {};
    return { items, camera: { ...view }, ...(Object.keys(d).length ? { dancers: d } : {}) };
  }

  function notifyLayout(): void {
    layout = currentLayout();
    try {
      opts.onLayoutChange?.(layout);
    } catch {
      /* a failing listener must not break the Stage */
    }
  }

  /** Placements changed for good: refit the camera frame, then report. */
  function commitPlacements(): void {
    refit();
    requestRender();
    notifyLayout();
  }

  /** Camera view changed for good: no refit. */
  function commitView(): void {
    layout = { ...layout, camera: { ...view } };
    try {
      opts.onLayoutChange?.(layout);
    } catch {
      /* ignore */
    }
  }

  /** Candidate list through settle; applied only when it is not null. */
  function tryPlace(index: number, cand: Placement): boolean {
    const next = settle(placements.map((p, i) => (i === index ? cand : p)));
    if (!next) return false;
    placements = next;
    applyPlacements();
    requestRender();
    return true;
  }

  function selectedIndex(): number {
    return selectedId === null ? -1 : ids.indexOf(selectedId);
  }

  function setLayout(next: Layout): void {
    layout = { items: { ...next.items }, camera: orbitClamp(next.camera), ...(next.dancers ? { dancers: { ...next.dancers } } : {}) };
    view = { ...layout.camera };
    dancers?.setOverrides(layout.dancers ?? {});
    dancerKey = '';
    placements = resolvePlacements(ids, layout, width / height);
    applyPlacements();
    refit();
    requestRender();
  }

  function resetLayout(): void {
    layout = { items: {}, camera: { ...DEFAULT_LAYOUT.camera } };
    view = { ...DEFAULT_VIEW };
    dancers?.clearOverrides();
    dancerKey = '';
    selectedDancer = null;
    placements = resolvePlacements(ids, layout, width / height);
    applyPlacements();
    refit();
    requestRender();
    try {
      opts.onLayoutChange?.({ items: {}, camera: { ...DEFAULT_VIEW } });
    } catch {
      /* ignore */
    }
  }

  function rotateSelected(deltaDeg: number): void {
    const i = selectedIndex();
    if (i < 0 || !Number.isFinite(deltaDeg)) return;
    const rotY = snapRotation(placements[i].rotY + deltaDeg, ROTATE_STEP);
    if (tryPlace(i, { ...placements[i], rotY })) commitPlacements();
  }

  function clampDancer(key: string, x: number, z: number): { x: number; z: number } {
    let nx = Math.min(DANCER_LIMIT.maxX, Math.max(DANCER_LIMIT.minX, x));
    let nz = Math.min(DANCER_LIMIT.maxZ, Math.max(DANCER_LIMIT.minZ, z));
    for (const o of dancers?.positions() ?? []) {
      if (o.key === key) continue;
      const dx = nx - o.x;
      const dz = nz - o.z;
      const d = Math.hypot(dx, dz);
      if (d < DANCER_SEPARATION) {
        const k = d > 1e-6 ? DANCER_SEPARATION / d : 1;
        nx = o.x + (d > 1e-6 ? dx * k : DANCER_SEPARATION);
        nz = o.z + (d > 1e-6 ? dz * k : 0);
      }
    }
    return { x: Math.min(DANCER_LIMIT.maxX, Math.max(DANCER_LIMIT.minX, nx)), z: Math.min(DANCER_LIMIT.maxZ, Math.max(DANCER_LIMIT.minZ, nz)) };
  }

  function commitDancers(): void {
    refit(); // a moved dancer must stay in the picture
    notifyLayout();
    updateRing();
    requestRender();
  }

  function moveSelected(dx: number, dz: number): void {
    if (selectedDancer && dancers) {
      const p = dancers.positionOf(selectedDancer);
      if (!p || !Number.isFinite(dx) || !Number.isFinite(dz)) return;
      const c = clampDancer(selectedDancer, p.x + dx, p.z + dz);
      dancers.moveTo(selectedDancer, c.x, c.z);
      commitDancers();
      return;
    }
    const i = selectedIndex();
    if (i < 0 || !Number.isFinite(dx) || !Number.isFinite(dz)) return;
    const p = placements[i];
    if (tryPlace(i, clampToPlatform({ x: p.x + dx, z: p.z + dz, rotY: p.rotY }))) commitPlacements();
  }

  function selectNext(dir: 1 | -1): PickerId | 'leave' {
    selectedDancer = null;
    const n = nextSelection(ids, selectedId, dir);
    if (n === 'leave') {
      selectedId = null;
    } else {
      selectedId = n;
    }
    updateRing();
    requestRender();
    return n === null ? 'leave' : n;
  }

  type Gesture = 'none' | 'drag' | 'orbit' | 'twist' | 'dragDancer' | 'spin';
  let gesture: Gesture = 'none';
  const pointers = new Map<number, Pt>();
  let grab = { x: 0, z: 0 };
  let twisted = false;
  let zoomed = false;
  let moved = false;

  function setArrangeMode(on: boolean): void {
    if (on === arranging) return;
    arranging = on;
    gesture = 'none';
    selectedDancer = null;
    canvas.style.cursor = '';
    pointers.clear();
    if (on) router.releaseAll();
    else refit(); // hit proxies follow the final placements
    updateRing();
    requestRender();
  }

  function floorPoint(e: PointerEvent): { x: number; z: number } | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const out = new Vector3();
    return raycaster.ray.intersectPlane(floor, out) ? { x: out.x, z: out.z } : null;
  }

  function pickInstrument(e: PointerEvent): PickerId | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    // The padded touch colliders first, so small instruments are as easy to grab as to play.
    for (const hit of raycaster.intersectObjects(proxies, false)) {
      let o: Object3D | null = byTarget.get(hit.object.userData.targetId as string)?.[0] ?? null;
      while (o) {
        const id = o.userData?.pickerId;
        if (typeof id === 'string') return id as PickerId;
        o = o.parent;
      }
    }
    for (const hit of raycaster.intersectObjects(root.children, true)) {
      let o: Object3D | null = hit.object;
      while (o) {
        const id = o.userData?.pickerId;
        if (typeof id === 'string') return id as PickerId;
        o = o.parent;
      }
    }
    return null;
  }

  /** Nearest dancer on the floor under the pointer (within 0.5), by floor position. */
  function pickDancer(e: PointerEvent): string | null {
    const fp = floorPoint(e);
    if (!fp || !dancers) return null;
    let best: string | null = null;
    let bestD = 0.5;
    for (const d of dancers.positions()) {
      const dist = Math.hypot(d.x - fp.x, d.z - fp.z);
      if (dist < bestD) {
        bestD = dist;
        best = d.key;
      }
    }
    return best;
  }

  function pairOf(): [Pt, Pt] | null {
    const pts = [...pointers.values()];
    return pts.length >= 2 ? [{ ...pts[0] }, { ...pts[1] }] : null;
  }
  let prevPair: [Pt, Pt] | null = null;

  function arrangeDown(e: PointerEvent): void {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      /* not every environment supports capture */
    }
    if (pointers.size === 1) {
      moved = false;
      twisted = false;
      zoomed = false;
      const id = pickInstrument(e);
      const dk = id === null && dancers?.isVisible() ? pickDancer(e) : null;
      if (dk !== null && dancers) {
        selectedDancer = dk;
        selectedId = null;
        const fp = floorPoint(e);
        const p = dancers.positionOf(dk);
        if (fp && p) {
          grab = { x: p.x - fp.x, z: p.z - fp.z };
          gesture = 'dragDancer';
          canvas.style.cursor = 'grabbing';
        }
        updateRing();
        requestRender();
      } else if (id !== null) {
        selectedId = id;
        selectedDancer = null;
        const fp = floorPoint(e);
        const i = ids.indexOf(id);
        if (fp && i >= 0) {
          grab = { x: placements[i].x - fp.x, z: placements[i].z - fp.z };
          gesture = e.button === 2 ? 'spin' : 'drag';
          canvas.style.cursor = gesture === 'spin' ? 'ew-resize' : 'grabbing';
        } else gesture = 'none';
        updateRing();
        requestRender();
      } else gesture = 'orbit';
    } else if (pointers.size === 2) {
      gesture = 'twist';
      prevPair = pairOf();
    }
  }

  function arrangeMove(e: PointerEvent): void {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);
    if (gesture === 'dragDancer') {
      const fp = floorPoint(e);
      if (!fp || !selectedDancer || !dancers) return;
      moved = true;
      const c = clampDancer(selectedDancer, fp.x + grab.x, fp.z + grab.z);
      dancers.moveTo(selectedDancer, c.x, c.z);
      updateRing();
      requestRender();
    } else if (gesture === 'spin') {
      const i = selectedIndex();
      if (i < 0) return;
      moved = true;
      tryPlace(i, { ...placements[i], rotY: normaliseDeg(placements[i].rotY + (cur.x - prev.x) * 0.8) });
    } else if (gesture === 'drag') {
      const i = selectedIndex();
      const fp = floorPoint(e);
      if (i < 0 || !fp) return;
      moved = true;
      tryPlace(i, { x: fp.x + grab.x, z: fp.z + grab.z, rotY: placements[i].rotY });
    } else if (gesture === 'orbit') {
      moved = true;
      view = orbitClamp({ ...view, yaw: view.yaw + (cur.x - prev.x) * 0.4, pitch: view.pitch + (cur.y - prev.y) * 0.4 });
      updateCamera();
      requestRender();
    } else if (gesture === 'twist') {
      const now = pairOf();
      if (!prevPair || !now) return;
      const { angleDeg, scale } = gestureDelta(prevPair, now);
      prevPair = now;
      const i = selectedIndex();
      if (i >= 0 && angleDeg !== 0) {
        if (tryPlace(i, { ...placements[i], rotY: applyTwist(placements[i].rotY, angleDeg) })) twisted = true;
      }
      if (scale !== 1) {
        view = orbitClamp({ ...view, zoom: view.zoom / scale });
        zoomed = true;
        updateCamera();
        requestRender();
      }
    }
  }

  function arrangeUp(e: PointerEvent): void {
    if (!pointers.delete(e.pointerId)) return;
    const was = gesture;
    gesture = 'none';
    prevPair = null;
    canvas.style.cursor = '';
    if (was === 'dragDancer' && moved) commitDancers();
    else if (was === 'spin' && moved) {
      const i = selectedIndex();
      if (i >= 0) tryPlace(i, { ...placements[i], rotY: normaliseDeg(snapRotation(placements[i].rotY, ROTATE_STEP)) });
      commitPlacements();
    } else if (was === 'drag' && moved) commitPlacements();
    else if (was === 'orbit' && moved) commitView();
    else if (was === 'twist') {
      const i = selectedIndex();
      if (twisted && i >= 0) {
        const rotY = snapRotation(placements[i].rotY, ROTATE_STEP);
        tryPlace(i, { ...placements[i], rotY: normaliseDeg(rotY) });
        commitPlacements();
      } else if (zoomed) commitView();
    }
    twisted = false;
    zoomed = false;
    moved = false;
  }

  function onWheel(e: WheelEvent): void {
    if (!arranging) return;
    e.preventDefault();
    view = orbitClamp({ ...view, zoom: view.zoom * Math.exp(e.deltaY * 0.001) });
    updateCamera();
    requestRender();
    commitView();
  }

  // ----- picking -----
  const router = createPointerRouter({ ...opts, flash });
  function hitsFor(e: PointerEvent): HitLike[] {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return [];
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -(((e.clientY - rect.top) / rect.height) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    // Nested colliders (a drum's centre inside its edge ring): the smallest one under the finger wins.
    const vol = (o: Object3D) => o.scale.x * o.scale.y * o.scale.z;
    return raycaster.intersectObjects(proxies, false).sort((a, b) => vol(a.object) - vol(b.object));
  }

  const onDown = (e: PointerEvent) => {
    e.preventDefault();
    if (arranging) arrangeDown(e);
    else router.down(e.pointerId, hitsFor(e));
  };
  const onMove = (e: PointerEvent) => {
    if (!arranging) return;
    if (gesture === 'none' && e.pointerType === 'mouse' && pointers.size === 0) {
      canvas.style.cursor = pickInstrument(e) !== null || pickDancer(e) !== null ? 'grab' : 'default';
    }
    arrangeMove(e);
  };
  const onUp = (e: PointerEvent) => {
    if (arranging) arrangeUp(e);
    else router.up(e.pointerId);
  };

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  const onContext = (e: Event) => {
    if (arranging) e.preventDefault();
  };
  canvas.addEventListener('contextmenu', onContext);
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
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('contextmenu', onContext);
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
    ringGeo.dispose();
    ringMat.dispose();
    markMat.dispose();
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
    labelRects,
    applyDialAction,
    rotateBy,
    zoomAssist,
    setDancers,
    setGrooveSource,
    setBatterySaver,
    setQuality: (i) => applyQuality({ ...i, slow: i.slow || slow }),
    setReducedMotion,
    setArrangeMode,
    setLayout,
    resetLayout,
    rotateSelected,
    moveSelected,
    selectNext,
    selected: () => selectedId ?? selectedDancer,
    dispose,
  };
}
