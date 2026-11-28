import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, TorusGeometry, Vector2 } from 'three';
import type { Target } from '../../instruments';
import { cowhideTexture, reptileTexture, woodTexture } from '../textures';
import { deco, fit, mat, playable , REAL_SIZE } from './common';

// TODO(cultural-review): every proportion below is a TBC placeholder, not a measurement.
export interface DrumDef {
  id: string;
  radius: number;
  height: number;
  /** Shell taper: bottom radius as a fraction of head radius (engoma tapers, engalabi is a cylinder). */
  taper: number;
  kind: 'engoma' | 'engalabi';
}

const DEFS: Record<string, Omit<DrumDef, 'id'>> = {
  // Metres before fit (fit scales the cluster to REAL_SIZE.drums, about 0.93x). TBC.
  'drum-low': { radius: 0.17, height: 0.72, taper: 0.45, kind: 'engoma' },
  'drum-mid': { radius: 0.13, height: 0.7, taper: 0.45, kind: 'engoma' },
  'drum-high': { radius: 0.1, height: 0.7, taper: 0.45, kind: 'engoma' },
  'drum-engalabi': { radius: 0.08, height: 1.15, taper: 1, kind: 'engalabi' },
};
const GAP = 0.03;
const PEGS = 8;

function shellProfile(d: DrumDef): Vector2[] {
  const rt = d.radius * 0.96;
  const rb = rt * d.taper;
  const pts: Vector2[] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps; // 0 bottom .. 1 top
    // Slight belly for engoma, straight for engalabi.
    const belly = d.kind === 'engoma' ? Math.sin(u * Math.PI) * 0.08 * d.radius : 0;
    pts.push(new Vector2(rb + (rt - rb) * u + belly, u * d.height));
  }
  pts.unshift(new Vector2(0.001, 0));
  return pts;
}

export function buildDrums(targets: readonly Target[]): Group {
  const inner = new Group();
  const byDrum = new Map<string, Map<string, Target>>();
  for (const t of targets) {
    if (!t.instrumentId.startsWith('drum-')) continue;
    let z = byDrum.get(t.instrumentId);
    if (!z) byDrum.set(t.instrumentId, (z = new Map()));
    z.set(t.zone, t);
  }
  const ids = [...byDrum.keys()].filter((id) => DEFS[id]);
  const defs: DrumDef[] = ids.map((id) => ({ id, ...DEFS[id] }));
  const total = defs.reduce((s, d) => s + d.radius * 2, 0) + GAP * Math.max(0, defs.length - 1);
  let x = -total / 2;
  for (const d of defs) {
    const one = buildDrum(d, byDrum.get(d.id)!);
    one.position.x = x + d.radius;
    x += d.radius * 2 + GAP;
    inner.add(one);
  }
  return fit(inner, total, REAL_SIZE.drums);
}

export function buildDrum(d: DrumDef, zones: Map<string, Target>): Group {
  const g = new Group();
  const wood = woodTexture();
  // Engoma heads are cowhide; the engalabi head is a reptile-type skin (colour and pattern only; TBC).
  const hide = d.kind === 'engalabi' ? reptileTexture() : cowhideTexture();
  const shellMat = mat({ color: 0xffffff, map: wood, roughness: 0.7 });
  deco(g, new LatheGeometry(shellProfile(d), 20), shellMat);

  // Hide head laced to the shell.
  const headY = d.height;
  const head = deco(g, new CylinderGeometry(d.radius, d.radius, d.radius * 0.08, 24), mat({ color: 0xffffff, map: hide, roughness: 0.9 }));
  head.position.y = headY;
  const rim = deco(g, new TorusGeometry(d.radius, d.radius * 0.05, 6, 24), shellMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = headY;

  // Pegs around the rim and cords down the shell (engoma lacing; TBC).
  const pegGeo = new CylinderGeometry(d.radius * 0.04, d.radius * 0.04, d.radius * 0.16, 6);
  const cordGeo = new BoxGeometry(d.radius * 0.024, 1, d.radius * 0.024);
  const pegMat = mat({ color: 0xffffff, map: wood });
  const cordMat = mat({ color: 0x8a6a45, roughness: 1 });
  const rb = d.radius * 0.96 * d.taper;
  const cordLen = d.height * 0.85;
  for (let i = 0; i < PEGS; i++) {
    const a = (i / PEGS) * Math.PI * 2;
    const peg = deco(g, pegGeo, pegMat);
    peg.position.set(Math.cos(a) * d.radius, headY - d.radius * 0.1, Math.sin(a) * d.radius);
    if (d.kind === 'engoma') {
      const cord = deco(g, cordGeo, cordMat);
      cord.scale.y = cordLen;
      const rMid = ((d.radius + rb) / 2) * 1.02;
      cord.position.set(Math.cos(a) * rMid, headY - cordLen / 2 - d.radius * 0.1, Math.sin(a) * rMid);
    }
  }

  // Playable zones: centre disc and edge ring on the head.
  const centre = zones.get('centre');
  if (centre) {
    const m = playable(g, new CylinderGeometry(d.radius * 0.5, d.radius * 0.5, d.radius * 0.06, 20), mat({ color: 0xd8c8a8, map: hide, glow: true, roughness: 0.9 }), centre);
    m.position.y = headY + d.radius * 0.06;
  }
  const edge = zones.get('edge');
  if (edge) {
    const m = playable(g, new TorusGeometry(d.radius * 0.76, d.radius * 0.17, 8, 24), mat({ color: 0xc9b896, map: hide, glow: true, roughness: 0.9 }), edge);
    m.rotation.x = Math.PI / 2;
    m.scale.z = 0.35; // flatten the ring onto the head
    m.position.y = headY + d.radius * 0.06;
  }
  return g;
}
