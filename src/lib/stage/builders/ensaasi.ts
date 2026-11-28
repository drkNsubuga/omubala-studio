import { CylinderGeometry, Group, SphereGeometry } from 'three';
import type { Target } from '../../instruments';
import { woodTexture } from '../textures';
import { deco, fit, mat, playable , REAL_SIZE } from './common';

// TODO(cultural-review): shape, size and number of shakers are TBC placeholders.
const GOURD_R = 0.17;
const GAP = 0.42;

/** Row of round gourd shakers on short handles, one per Target, standing upright. */
export function buildEnsaasi(targets: readonly Target[]): Group {
  const inner = new Group();
  const shakers = targets.filter((t) => t.zone === 'shaker');
  const n = shakers.length;
  const wood = woodTexture();
  const handleMat = mat({ color: 0xffffff, map: wood, roughness: 0.75 });
  const sphere = new SphereGeometry(GOURD_R, 20, 14);
  const handle = new CylinderGeometry(0.03, 0.04, 0.2, 10);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * GAP;
    const scale = 0.85 + 0.15 * (i / Math.max(1, n - 1));
    const h = deco(inner, handle, handleMat);
    h.position.set(x, 0.1, 0);
    const g = playable(inner, sphere, mat({ color: 0xc9a46a, roughness: 0.6, glow: true }), shakers[i]);
    g.scale.set(scale, scale * 1.15, scale);
    g.position.set(x, 0.2 + GOURD_R * scale * 1.15, 0);
  }
  return fit(inner, Math.max(GAP, (n - 1) * GAP + GOURD_R * 2), REAL_SIZE.ensaasi);
}
