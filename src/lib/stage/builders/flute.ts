import { BoxGeometry, CylinderGeometry, Group } from 'three';
import type { Target } from '../../instruments';
import { bambooTexture } from '../textures';
import { deco, fit, mat, playable , REAL_SIZE } from './common';

// TODO(cultural-review): tube length, bore and hole spacing are TBC placeholders.
const LENGTH = 1.4;
const RADIUS = 0.055;
const TUBE_Y = 0.2;

/** Cane tube lying along x, finger holes on top, the blowing end on the left. */
export function buildFlute(targets: readonly Target[]): Group {
  const inner = new Group();
  const holes = targets.filter((t) => t.zone === 'hole');
  const cane = bambooTexture();

  const tube = deco(
    inner,
    new CylinderGeometry(RADIUS, RADIUS, LENGTH, 16),
    mat({ color: 0xffffff, map: cane, roughness: 0.55 }),
  );
  tube.rotation.z = Math.PI / 2;
  tube.position.y = TUBE_Y;

  // Dark blowing opening near the left end.
  const blow = deco(
    inner,
    new CylinderGeometry(0.03, 0.03, 0.02, 10),
    mat({ color: 0x1a120a, roughness: 1 }),
  );
  blow.position.set(-LENGTH / 2 + 0.2, TUBE_Y + RADIUS, 0);

  // Finger holes spaced over the right 60 % of the tube.
  const n = holes.length;
  const span = LENGTH * 0.6;
  const x0 = LENGTH / 2 - 0.1 - span;
  const step = n > 1 ? span / (n - 1) : 0;
  const pad = new CylinderGeometry(0.055, 0.055, 0.03, 12);
  for (let i = 0; i < n; i++) {
    const m = playable(
      inner,
      pad,
      mat({ color: 0x3a2a1a, map: cane, roughness: 0.7, glow: true }),
      holes[i],
    );
    m.position.set(x0 + step * i, TUBE_Y + RADIUS + 0.005, 0);
  }

  // Two small cradles so the tube does not float.
  const cradleGeo = new BoxGeometry(0.06, TUBE_Y - RADIUS * 0.5, 0.18);
  const cradleMat = mat({ color: 0x2b2030, roughness: 1 });
  for (const x of [-LENGTH * 0.3, LENGTH * 0.3]) {
    const c = deco(inner, cradleGeo, cradleMat);
    c.position.set(x, (TUBE_Y - RADIUS * 0.5) / 2, 0);
  }
  inner.rotation.z = 0.24; // slight diagonal so the finger holes read clearly
  return fit(inner, LENGTH, REAL_SIZE.flute);
}
