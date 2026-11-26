import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { DirectionalLight, Group, HemisphereLight, PCFSoftShadowMap } from 'three';
import type { CylinderGeometry, Mesh } from 'three';
import { loadTargets, tunings } from '../instruments';
import type { Target } from '../instruments';
import type { PickerId } from '../picker';
import { buildInstrument } from './builders';
import {
  PointerTracker,
  SHADOW_MAP_SIZE,
  buildLights,
  clampPixelRatio,
  createPointerRouter,
  pickTarget,
} from './scene';

// Not covered here: "createStage throwing falls back to the Fallback_View" (Requirement 14.7).
// That behaviour lives in the App/Stage3D wiring and is tested with that task.

const { targets } = loadTargets(tunings);
const PICKER_IDS: PickerId[] = ['drums', 'xylophone', 'flute', 'adungu', 'akogo', 'enkwanzi'];

function targetsFor(pickerId: PickerId): Target[] {
  return targets.filter((t) =>
    pickerId === 'drums' ? t.instrumentId.startsWith('drum-') : t.instrumentId === pickerId,
  );
}

function playableIds(g: Group): Set<string> {
  const ids = new Set<string>();
  g.traverse((o) => {
    if (typeof o.userData.targetId === 'string') ids.add(o.userData.targetId);
  });
  return ids;
}

describe('stage builders (Requirement 14.2)', () => {
  for (const id of PICKER_IDS) {
    it(`${id}: non-empty Group with a playable mesh for every Target`, () => {
      const ts = targetsFor(id);
      expect(ts.length).toBeGreaterThan(0);
      const g = buildInstrument(id, ts);
      expect(g).not.toBeNull();
      expect(g).toBeInstanceOf(Group);
      expect(g!.children.length).toBeGreaterThan(0);
      let meshes = 0;
      g!.traverse((o) => {
        if ((o as Mesh).isMesh) meshes++;
      });
      expect(meshes).toBeGreaterThan(0);
      const ids = playableIds(g!);
      for (const t of ts) expect(ids.has(t.id)).toBe(true);
    });
  }

  it('adungu: one playable string per Target, tube neck, no box strings, thin after fit (Requirement 21)', () => {
    const ts = targetsFor('adungu');
    const g = buildInstrument('adungu', ts)!;
    const inner = g.children[0];
    const stringMeshes: Mesh[] = [];
    let tubes = 0;
    g.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      if (m.geometry.type === 'TubeGeometry') tubes++;
      if (typeof m.userData.targetId === 'string') stringMeshes.push(m);
    });
    expect(tubes).toBe(1);
    expect(stringMeshes.map((m) => m.userData.targetId)).toEqual(ts.map((t) => t.id));
    for (const m of stringMeshes) {
      expect(m.geometry.type).not.toBe('BoxGeometry');
      expect(typeof m.userData.vibrate).toBe('function');
      const r = (m.geometry as CylinderGeometry).parameters.radiusTop * inner.scale.x;
      expect(r).toBeGreaterThanOrEqual(0.004 - 1e-9);
      expect(r).toBeLessThanOrEqual(0.006 + 1e-9);
    }
  });

  it('unknown picker id builds nothing', () => {
    expect(buildInstrument('nope', [])).toBeNull();
  });
});

describe('scene setup (Requirement 14.3)', () => {
  it('has one shadow-casting DirectionalLight and one HemisphereLight', () => {
    const { sun, hemi } = buildLights();
    expect(sun).toBeInstanceOf(DirectionalLight);
    expect(hemi).toBeInstanceOf(HemisphereLight);
    expect(sun.castShadow).toBe(true);
    expect(sun.shadow.mapSize.x).toBe(512);
    expect(sun.shadow.mapSize.y).toBe(512);
    expect(SHADOW_MAP_SIZE).toBe(512);
    expect(PCFSoftShadowMap).toBeDefined();
  });

  it('caps the pixel ratio at 1.5', () => {
    expect(clampPixelRatio(3)).toBe(1.5);
    expect(clampPixelRatio(1)).toBe(1);
    expect(clampPixelRatio(Number.NaN)).toBe(1);
  });
});

describe('picking (Requirements 14.4, 14.5)', () => {
  const hit = (targetId?: string) => ({ object: { userData: targetId ? { targetId } : {}, parent: null } });

  it('pickTarget returns the first hit carrying a targetId, walking up parents', () => {
    const parent = { userData: { targetId: 'p' }, parent: null };
    expect(pickTarget([hit(), hit('a'), hit('b')])).toBe('a');
    expect(pickTarget([{ object: { userData: {}, parent } }])).toBe('p');
    expect(pickTarget([])).toBeNull();
    expect(pickTarget([hit()])).toBeNull();
  });

  it('a hit calls onPlay with the mesh targetId; a miss calls nothing', () => {
    const onPlay = vi.fn();
    const onRelease = vi.fn();
    const r = createPointerRouter({ onPlay, onRelease });
    expect(r.down(1, [hit('xylophone-3')])).toBe('xylophone-3');
    expect(onPlay).toHaveBeenCalledExactlyOnceWith('xylophone-3');
    onPlay.mockClear();
    expect(r.down(2, [])).toBeNull();
    expect(r.down(3, [hit()])).toBeNull();
    expect(onPlay).not.toHaveBeenCalled();
    expect(onRelease).not.toHaveBeenCalled();
    expect(r.up(2)).toBeNull();
    expect(onRelease).not.toHaveBeenCalled();
  });

  it('several pointer ids each play and release their own Target', () => {
    const onPlay = vi.fn();
    const onRelease = vi.fn();
    const flash = vi.fn();
    const r = createPointerRouter({ onPlay, onRelease, flash });
    r.down(10, [hit('a')]);
    r.down(11, [hit('b')]);
    r.down(12, [hit('c')]);
    expect(onPlay.mock.calls.map((c) => c[0])).toEqual(['a', 'b', 'c']);
    expect(r.tracker.size).toBe(3);
    r.up(11);
    expect(onRelease).toHaveBeenCalledExactlyOnceWith('b');
    expect(flash).toHaveBeenCalledWith('b', false);
    expect(r.tracker.size).toBe(2);
    r.releaseAll();
    expect(onRelease.mock.calls.map((c) => c[0]).sort()).toEqual(['a', 'b', 'c']);
  });

  it('PointerTracker maps pointer id to Target and forgets on release', () => {
    const t = new PointerTracker();
    t.press(1, 'x');
    expect(t.release(1)).toBe('x');
    expect(t.release(1)).toBeUndefined();
  });
});

const raw = import.meta.glob<string>('./**/*.ts', { query: '?raw', import: 'default', eager: true });

describe('asset audit under src/lib/stage (Requirements 14.2, 16.2, 16.5)', () => {
  const ALLOWED_ADDONS = [
    'three/addons/loaders/GLTFLoader.js',
    'three/addons/libs/meshopt_decoder.module.js',
    'three/addons/utils/SkeletonUtils.js',
  ];
  const ALLOWED_GLBS = ['dancer-male.glb', 'dancer-female.glb', 'dancers-anims.glb'];
  const sources = Object.keys(raw).filter((f) => !f.endsWith('.test.ts'));
  const isDancers = (f: string) => f === './dancers.ts';

  it('allows the three addon specifiers only in dancers.ts; no other loaders or three/examples', () => {
    expect(sources.length).toBeGreaterThan(0);
    for (const f of sources) {
      const specs = [...raw[f].matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
      for (const s of specs) {
        expect(s.includes('three/examples'), `${f} imports ${s}`).toBe(false);
        if (s.includes('three/addons')) {
          expect(isDancers(f), `${f} imports ${s}`).toBe(true);
          expect(ALLOWED_ADDONS, `${f} imports ${s}`).toContain(s);
        }
        expect(/\.(png|jpe?g|glb|gltf|obj|fbx|hdr)(\?.*)?$/i.test(s), `${f} imports ${s}`).toBe(false);
      }
    }
  });

  it('allows the three .glb URL strings only in dancers.ts, and no other model or image reference', () => {
    const ref = /[\w./-]+\.(png|jpe?g|webp|gif|glb|gltf|obj|fbx|hdr)\b/gi;
    for (const f of sources) {
      const found = [...raw[f].matchAll(ref)].map((m) => m[0]);
      if (isDancers(f)) {
        for (const r of found) {
          expect(ALLOWED_GLBS.some((g) => r.endsWith(g)), `${f} references ${r}`).toBe(true);
        }
        for (const g of ALLOWED_GLBS) expect(raw[f].includes(`models/${g}`), `${f} lacks ${g}`).toBe(true);
      } else {
        expect(found, `${f} references ${found.join(', ')}`).toEqual([]);
      }
    }
  });

  it('public/models holds exactly the three .glb files and LICENSE-quaternius.txt', () => {
    const dir = fileURLToPath(new URL('../../../public/models', import.meta.url));
    expect(readdirSync(dir).sort()).toEqual([...ALLOWED_GLBS, 'LICENSE-quaternius.txt'].sort());
  });
});
