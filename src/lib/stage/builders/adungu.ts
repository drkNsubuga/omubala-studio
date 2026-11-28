import {
  Box3,
  BoxGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  QuadraticBezierCurve3,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Mesh } from 'three';
import type { Target } from '../../instruments';
import { BASE_FOOTPRINT } from '../layout';
import { cowhideTexture, woodTexture } from '../textures';
import { deco, fit, mat, playable , REAL_SIZE } from './common';
import {
  BODY_Y,
  BOWL_H,
  BOWL_R,
  BOWL_SX,
  NECK_P0,
  NECK_P1,
  NECK_P2,
  SOUNDBOARD_Y,
  STRING_COLOR,
  STRING_ROUGHNESS,
  TOP,
  neckAt,
  stringOffset,
  stringSpec,
} from './adungu-spec';

// TODO(cultural-review): bowl shape, neck arch, peg and string count/spacing, and string colour are TBC placeholders.
const BOWL_SZ = 0.8;

/** Boat-shaped bowl, hide soundboard, one smooth tube neck, pegs, a string holder, and thin strings. */
export function buildAdungu(targets: readonly Target[]): Group {
  const inner = new Group();
  const strings = targets.filter((t) => t.zone === 'string');
  const n = strings.length;
  const woodMat = mat({ color: 0xffffff, map: woodTexture(), roughness: 0.7 });

  const profile: Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    profile.push(new Vector2(Math.max(0.001, BOWL_R * Math.sin(u * Math.PI * 0.5)), u * BOWL_H));
  }
  const bowl = deco(inner, new LatheGeometry(profile, 20), woodMat);
  bowl.scale.set(BOWL_SX, 1, BOWL_SZ);
  bowl.position.y = BODY_Y;

  const board = deco(
    inner,
    new CylinderGeometry(BOWL_R, BOWL_R, 0.02, 20),
    mat({ color: 0xffffff, map: cowhideTexture(), roughness: 0.9 }),
  );
  board.scale.set(BOWL_SX, 1, BOWL_SZ);
  board.position.y = TOP + 0.01;

  const base = deco(inner, new BoxGeometry(0.5, BODY_Y, 0.3), woodMat);
  base.position.y = BODY_Y / 2;

  // One smooth curved tube for the neck.
  const curve = new QuadraticBezierCurve3(
    new Vector3(NECK_P0.x, NECK_P0.y, 0),
    new Vector3(NECK_P1.x, NECK_P1.y, 0),
    new Vector3(NECK_P2.x, NECK_P2.y, 0),
  );
  deco(inner, new TubeGeometry(curve, 32, 0.03, 8, false), woodMat);

  // Tuning pegs (decorative) and the string holder bar (decorative).
  const pegGeo = new CylinderGeometry(0.018, 0.018, 0.1, 8);
  pegGeo.rotateX(Math.PI / 2); // axis along z
  const pegMat = mat({ color: 0x3a2a1c, roughness: 0.6 });
  const specsAt1 = Array.from({ length: n }, (_, i) => stringSpec(i, n, 1));
  for (const sp of specsAt1) {
    const p = deco(inner, pegGeo, pegMat);
    p.position.set(sp.peg.x, sp.peg.y, 0);
  }
  const hx = specsAt1.map((s) => s.holder.x);
  const lo = n > 0 ? Math.min(...hx) : -0.45;
  const hi = n > 0 ? Math.max(...hx) : 0.35;
  const holder = deco(inner, new BoxGeometry(hi - lo + 0.1, 0.03, 0.06), pegMat);
  holder.position.set((lo + hi) / 2, SOUNDBOARD_Y + 0.015, 0);

  // Inner scale s from the non-string parts; strings lie inside this box, so fit() applies the same s.
  inner.updateMatrixWorld(true);
  const box = new Box3().setFromObject(inner);
  const width = box.isEmpty() ? 0 : box.max.x - box.min.x;
  const s = width > 1e-6 ? Math.min(BASE_FOOTPRINT, REAL_SIZE.adungu) / width : 1;

  for (let i = 0; i < n; i++) {
    const sp = stringSpec(i, n, s);
    const geo = new CylinderGeometry(sp.radius, sp.radius, 1, 6, 12, true);
    const m = playable(
      inner,
      geo,
      mat({ color: STRING_COLOR, roughness: STRING_ROUGHNESS, glow: true }),
      strings[i],
    );
    const dx = sp.holder.x - sp.peg.x;
    const dy = sp.holder.y - sp.peg.y;
    m.scale.y = sp.length;
    m.position.set((sp.peg.x + sp.holder.x) / 2, (sp.peg.y + sp.holder.y) / 2, 0);
    m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; // local +y runs peg -> holder
    attachVibrate(m, s);
  }
  return fit(inner, 1.6, REAL_SIZE.adungu);
}

function attachVibrate(m: Mesh, innerScale: number): void {
  const pos = m.geometry.getAttribute('position');
  const rest = Float32Array.from(pos.array as ArrayLike<number>);
  const vibrate = (ageMs: number, reduced: boolean): void => {
    for (let k = 0; k < pos.count; k++) {
      const u = rest[k * 3 + 1] + 0.5; // unit-height cylinder: y in -0.5..0.5
      // Local x is perpendicular to the string in the instrument plane; offsets are final scene units.
      pos.setX(k, rest[k * 3] + stringOffset(u, ageMs, reduced) / innerScale);
    }
    pos.needsUpdate = true;
  };
  m.userData.vibrate = vibrate;
}

export { neckAt };
