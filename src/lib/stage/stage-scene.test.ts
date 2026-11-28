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
  rejectSettle: false,
  lastScene: { value: null as unknown },
}));

vi.mock('./dancers', async (orig) => {
  const actual = await orig<typeof import('./dancers')>();
  return { ...actual, loadDancerAssets: h.loadDancerAssets };
});

vi.mock('./arrange', async (orig) => {
  const actual = await orig<typeof import('./arrange')>();
  return { ...actual, settle: (p: Parameters<typeof actual.settle>[0]) => (h.rejectSettle ? null : actual.settle(p)) };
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
  onRelease: ReturnType<typeof vi.fn>;
  onLayoutChange: ReturnType<typeof vi.fn>;
  canvas: HTMLCanvasElement;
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
  const onRelease = vi.fn();
  const onLayoutChange = vi.fn();
  const stage = createStage(canvas, { onPlay, onRelease, onLayoutChange, transparent: true, ...extra });
  // The scene is not exposed; find it through the first render call's argument.
  const m: Made = { stage, scene: undefined as unknown as Object3D, onPlay, onRelease, onLayoutChange, canvas };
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
  h.rejectSettle = false;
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

// ---------- Arrange mode and string vibration (Requirements 21.5, 21.6, 22) ----------

function fire(m: Made, type: string, ev: Record<string, unknown>): void {
  const calls = (m.canvas.addEventListener as unknown as ReturnType<typeof vi.fn>).mock.calls;
  for (const [name, fn] of calls) {
    if (name === type) (fn as (e: unknown) => void)({ preventDefault: () => {}, pointerId: 1, ...ev });
  }
}
const ptr = (m: Made, type: 'pointerdown' | 'pointermove' | 'pointerup', x: number, y: number, pointerId = 1) =>
  fire(m, type, { clientX: x, clientY: y, pointerId });

/** Screen point just under the top of the first Target of an instrument. */
function pointOnInstrument(m: Made, targetId: string): { x: number; y: number } {
  const p = m.stage.labelPositions().find((l) => l.targetId === targetId)!;
  return { x: p.x, y: p.y + 14 };
}

describe('Arrange mode (Requirements 22.2 to 22.12)', () => {
  const drumId = () => groupsFor('drums')[0].targets[0].id;
  function arrangeDrums(): Made {
    const m = make();
    m.stage.setInstruments(groupsFor('drums', 'xylophone'));
    m.stage.resize(800, 600);
    frames(2);
    return m;
  }

  it('releases a held Target when Arrange starts, and then plays nothing', () => {
    const m = arrangeDrums();
    const { x, y } = pointOnInstrument(m, drumId());
    ptr(m, 'pointerdown', x, y);
    expect(m.onPlay).toHaveBeenCalledTimes(1);
    m.stage.setArrangeMode(true);
    expect(m.onRelease).toHaveBeenCalledWith(drumId());
    ptr(m, 'pointerup', x, y);
    ptr(m, 'pointerdown', x, y);
    expect(m.onPlay).toHaveBeenCalledTimes(1);
    expect(m.stage.selected()).toBe('drums');
  });

  it('moves an instrument by dragging and commits once', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    const { x, y } = pointOnInstrument(m, drumId());
    ptr(m, 'pointerdown', x, y);
    ptr(m, 'pointermove', x + 40, y);
    ptr(m, 'pointermove', x + 80, y);
    expect(m.onLayoutChange).not.toHaveBeenCalled();
    ptr(m, 'pointerup', x + 80, y);
    expect(m.onLayoutChange).toHaveBeenCalledTimes(1);
    const layout = m.onLayoutChange.mock.calls[0][0];
    expect(layout.items.drums).toBeDefined();
    expect(m.onPlay).not.toHaveBeenCalled();
  });

  it('a drag on empty space changes only the camera view', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    const before = h.renders.length;
    ptr(m, 'pointerdown', 4, 4);
    ptr(m, 'pointermove', 44, 24);
    frames(2);
    ptr(m, 'pointerup', 44, 24);
    expect(h.renders.length).toBeGreaterThan(before);
    expect(m.onLayoutChange).toHaveBeenCalledTimes(1);
    const layout = m.onLayoutChange.mock.calls[0][0];
    expect(layout.items).toEqual({});
    expect(layout.camera.yaw).not.toBe(0);
  });

  it('a keyboard move commits once and refits the camera', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    expect(m.stage.selectNext(1)).toBe('drums');
    frames(2);
    const before = h.renders.at(-1);
    m.stage.moveSelected(0.2, 0);
    frames(2);
    expect(m.onLayoutChange).toHaveBeenCalledTimes(1);
    expect(h.renders.at(-1)).not.toEqual(before);
  });

  it('dial actions use the keyboard paths: move, rotate, zoom and orbit clamp', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    m.stage.applyDialAction('select-next');
    expect(m.stage.selected()).toBe('drums');
    m.stage.applyDialAction('rotate-right');
    expect(m.onLayoutChange.mock.calls.at(-1)![0].items.drums.rotY).toBe(15);
    for (let i = 0; i < 30; i++) m.stage.applyDialAction('zoom-in');
    expect(m.onLayoutChange.mock.calls.at(-1)![0].camera.zoom).toBeGreaterThanOrEqual(0.6);
    for (let i = 0; i < 40; i++) m.stage.applyDialAction('orbit-up');
    expect(m.onLayoutChange.mock.calls.at(-1)![0].camera.pitch).toBeLessThanOrEqual(60);
  });

  it('rotateBy is live without a commit, then snaps and commits once', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    m.stage.selectNext(1);
    m.stage.rotateBy(7);
    expect(m.onLayoutChange).not.toHaveBeenCalled();
    m.stage.rotateBy(3, { commit: true });
    expect(m.onLayoutChange).toHaveBeenCalledTimes(1);
    expect(m.onLayoutChange.mock.calls[0][0].items.drums.rotY % 15).toBe(0);
  });

  it('labelRects gives a rect per Target and the selected item, and zoomAssist stays in range', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    m.stage.selectNext(1);
    const r = m.stage.labelRects();
    expect(r.targets.length).toBeGreaterThan(0);
    expect(r.selected).not.toBeNull();
    m.stage.zoomAssist();
    const z = m.onLayoutChange.mock.calls.at(-1)?.[0].camera.zoom ?? 1;
    expect(z).toBeGreaterThanOrEqual(0.6);
    expect(z).toBeLessThanOrEqual(1.6);
  });

  it('rotateSelected snaps to 15 degrees', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    m.stage.selectNext(1);
    m.stage.rotateSelected(15);
    expect(m.onLayoutChange.mock.calls[0][0].items.drums.rotY).toBe(15);
  });

  it('keeps the old placement when settle rejects a move', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    m.stage.selectNext(1);
    h.rejectSettle = true;
    m.stage.moveSelected(0.2, 0);
    m.stage.rotateSelected(15);
    expect(m.onLayoutChange).not.toHaveBeenCalled();
  });

  it('setLayout does not notify; resetLayout restores defaults and notifies once', () => {
    const m = arrangeDrums();
    m.stage.setLayout({
      items: { drums: { x: 0.5, z: 0, rotY: 30 } },
      camera: { yaw: 10, pitch: 30, zoom: 1.2 },
    });
    expect(m.onLayoutChange).not.toHaveBeenCalled();
    m.stage.resetLayout();
    expect(m.onLayoutChange).toHaveBeenCalledTimes(1);
    expect(m.onLayoutChange.mock.calls[0][0]).toEqual({ items: {}, camera: { yaw: 0, pitch: 14, zoom: 1 } });
  });

  it('wheel zooms the camera and reports the view', () => {
    const m = arrangeDrums();
    m.stage.setArrangeMode(true);
    fire(m, 'wheel', { deltaY: -200 });
    expect(m.onLayoutChange.mock.calls[0][0].camera.zoom).toBeLessThan(1);
  });
});

describe('adungu string vibration (Requirements 21.5, 21.6)', () => {
  function setup(reduced: boolean) {
    const m = make();
    m.stage.setInstruments(groupsFor('adungu'));
    m.stage.setReducedMotion(reduced);
    m.stage.resize(800, 600);
    const scene = sceneOf(m);
    const id = groupsFor('adungu')[0].targets[0].id;
    const mesh = find<Mesh>(scene, (o) => o.userData?.targetId === id && typeof o.userData.vibrate === 'function')!;
    const vibrate = vi.fn();
    mesh.userData.vibrate = vibrate;
    return { m, id, vibrate };
  }

  it('vibrates a hit string, then rests it', () => {
    const { m, id, vibrate } = setup(false);
    m.stage.flash(id, true);
    frames(3);
    expect(vibrate).toHaveBeenCalled();
    frames(40, 17);
    const last = vibrate.mock.calls.at(-1)!;
    expect(last[0]).toBe(400);
  });

  it('does not vibrate under reduced motion', () => {
    const { m, id, vibrate } = setup(true);
    m.stage.flash(id, true);
    frames(3);
    expect(vibrate).not.toHaveBeenCalled();
  });
});