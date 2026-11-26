import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Box3, Group, Mesh, PointLight, Points } from 'three';
import type { Object3D } from 'three';
import { loadTargets, tunings } from '../instruments';
import type { Target } from '../instruments';
import type { PickerId } from '../picker';
import { BEAT_BASE } from './fx';

// Stage scene behaviour with the WebGL renderer replaced by a recording fake (Requirements
// 15.16, 16.9, 17.2, 17.3, 17.8, 17.9).

const h = vi.hoisted(() => ({
  renders: [] as { x: number; y: number; z: number }[],
  loadDancerAssets: vi.fn(),
  lastScene: { value: null as unknown },
}));

vi.mock('./dancers', async (orig) => {
  const actual = await orig<typeof import('./dancers')>();
  return { ...actual, loadDancerAssets: h.loadDancerAssets };
});

import { createStage } from './scene';
import type { StageHandle, StageOptions } from './scene';

const { targets } = loadTargets(tunings);
function groupsFor(...ids: PickerId[]): { pickerId: PickerId; targets: Target[] }[] {
  return ids.map((pickerId) => ({
    pickerId,
    targets: targets.filter((t) =>
      pickerId === 'drums' ? t.instrumentId.startsWith('drum-') : t.instrumentId === pickerId,
    ),
  }));
}

let rafQueue: FrameRequestCallback[] = [];
let clock = 0;
/** Runs the queued animation-frame callbacks once, `stepMs` apart. */
function frames(count = 1, stepMs = 17): void {
  for (let i = 0; i < count; i++) {
    const batch = rafQueue;
    rafQueue = [];
    clock += stepMs;
    for (const cb of batch) cb(clock);
  }
}
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
};

interface Made {
  stage: StageHandle;
  scene: Object3D;
  onPlay: ReturnType<typeof vi.fn>;
}
let made: Made[] = [];
function make(extra: Partial<StageOptions> = {}): Made {
  const canvas = {
    style: {},
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
  } as unknown as HTMLCanvasElement;
  const onPlay = vi.fn();
  const stage = createStage(canvas, { onPlay, onRelease: vi.fn(), transparent: true, ...extra });
  // The scene is not exposed; find it through the first render call's argument.
  const m: Made = { stage, scene: undefined as unknown as Object3D, onPlay };
  made.push(m);
  return m;
}
/** Reads the scene the fake renderer was last given. */
function sceneOf(m: Made): Object3D {
  m.stage.setBatterySaver(false); // requests a render
  frames(2);
  const r = h.lastScene.value;
  expect(r).toBeTruthy();
  return r as Object3D;
}

beforeEach(() => {
  h.renders.length = 0;
  h.loadDancerAssets.mockReset();
  rafQueue = [];
  clock = 1000;
  h.lastScene.value = null;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => rafQueue.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {
    rafQueue = [];
  });
  vi.stubGlobal('devicePixelRatio', 2);
});
afterEach(() => {
  for (const m of made) m.stage.dispose();
  made = [];
  vi.unstubAllGlobals();
});

vi.mock('three', async (orig) => {
  const actual = await orig<typeof import('three')>();
  class FakeRenderer {
    shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
    setPixelRatio = vi.fn();
    setClearColor = vi.fn();
    setSize = vi.fn();
    dispose = vi.fn();
    render = vi.fn((scene: Object3D, camera: { position: { x: number; y: number; z: number } }) => {
      h.lastScene.value = scene;
      const { x, y, z } = camera.position;
      h.renders.push({ x, y, z });
    });
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});

const find = <T extends Object3D>(scene: Object3D, test: (o: Object3D) => boolean): T | undefined => {
  let out: Object3D | undefined;
  scene.traverse((o) => {
    if (!out && test(o)) out = o;
  });
  return out as T | undefined;
};

describe('camera frame and platform (Requirements 17.2, 17.3)', () => {
  it('recomputes the camera on resize and on setInstruments', () => {
    const { stage } = make();
    stage.setInstruments(groupsFor('drums'));
    stage.resize(800, 600);
    frames(2);
    const wide = h.renders.at(-1);
    stage.resize(300, 800);
    frames(2);
    const tall = h.renders.at(-1);
    expect(tall).not.toEqual(wide);
    stage.setInstruments(groupsFor('drums', 'xylophone', 'flute'));
    frames(2);
    expect(h.renders.at(-1)).not.toEqual(tall);
  });

  it('keeps the platform margin at most 0.3 on every side', () => {
    const m = make();
    m.stage.setInstruments(groupsFor('drums', 'xylophone'));
    m.stage.resize(800, 600);
    const scene = sceneOf(m);
    const platform = find<Mesh>(scene, (o) => (o as Mesh).isMesh && (o as Mesh).receiveShadow)!;
    const root = scene.children.find((c) => c instanceof Group && c.children.some((k) => k.userData?.targetId !== undefined || k.children.length))!;
    const bb = new Box3().setFromObject(root);
    const pb = new Box3().setFromObject(platform);
    expect(bb.min.x - pb.min.x).toBeLessThanOrEqual(0.3 + 1e-6);
    expect(pb.max.x - bb.max.x).toBeLessThanOrEqual(0.3 + 1e-6);
    expect(pb.max.z - bb.max.z).toBeLessThanOrEqual(0.3 + 1e-6);
    expect(bb.min.z - pb.min.z).toBeLessThanOrEqual(0.3 + 1e-6);
  });
});

describe('hit effects and Beat_Light (Requirements 17.8, 17.9)', () => {
  const sparkCount = (scene: Object3D) => find<Points>(scene, (o) => (o as Points).isPoints)!.geometry.drawRange.count;
  const firstId = () => groupsFor('drums')[0].targets[0].id;

  it('adds sparks on a hit under normal motion', () => {
    const m = make();
    m.stage.setInstruments(groupsFor('drums'));
    m.stage.resize(800, 600);
    const scene = sceneOf(m);
    m.stage.flash(firstId(), true);
    expect(sparkCount(scene)).toBeGreaterThan(0);
  });

  it('adds no sparks under reduced motion', () => {
    const m = make();
    m.stage.setInstruments(groupsFor('drums'));
    m.stage.setReducedMotion(true);
    m.stage.resize(800, 600);
    const scene = sceneOf(m);
    m.stage.flash(firstId(), true);
    expect(sparkCount(scene)).toBe(0);
  });

  it('holds the Beat_Light at BEAT_BASE while idle', () => {
    const m = make();
    m.stage.setInstruments(groupsFor('drums'));
    m.stage.resize(800, 600);
    const scene = sceneOf(m);
    frames(5);
    const light = find<PointLight>(scene, (o) => (o as PointLight).isPointLight)!;
    expect(light.intensity).toBe(BEAT_BASE);
  });
});

describe('dancers (Requirements 15.16, 16.9)', () => {
  it('requests no model while the mode is off', async () => {
    const m = make();
    m.stage.setInstruments(groupsFor('drums'));
    m.stage.setDancers({ mode: 'off', who: 'both' });
    frames(2);
    await settle();
    expect(h.loadDancerAssets).not.toHaveBeenCalled();
  });

  it('calls onDancerFail once on a rejected load and keeps the instruments', async () => {
    h.loadDancerAssets.mockRejectedValue(new Error('network'));
    const onDancerFail = vi.fn();
    const m = make({ onDancerFail });
    m.stage.setInstruments(groupsFor('drums'));
    m.stage.resize(800, 600);
    m.stage.setDancers({ mode: 'lead', who: 'both' });
    await settle();
    m.stage.setDancers({ mode: 'group', who: 'both' });
    await settle();
    expect(h.loadDancerAssets).toHaveBeenCalledTimes(1);
    expect(onDancerFail).toHaveBeenCalledTimes(1);

    const scene = sceneOf(m);
    const before = h.renders.length;
    m.stage.flash(groupsFor('drums')[0].targets[0].id, true);
    frames(2);
    expect(h.renders.length).toBeGreaterThan(before);
    expect(find<Points>(scene, (o) => (o as Points).isPoints)!.geometry.drawRange.count).toBeGreaterThan(0);
  });
});
