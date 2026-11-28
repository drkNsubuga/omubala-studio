import { BoxGeometry, CylinderGeometry, Group } from 'three';
import type { Target } from '../../instruments';
import { woodTexture } from '../textures';
import { deco, fit, gradeByPitch, mat, playable , REAL_SIZE } from './common';

// TODO(cultural-review): box size, tine count, and tine lengths are TBC placeholders.
const BOX_W = 1.0;
const BOX_H = 0.22;
const BOX_D = 0.6;
const MAX_TINE = 0.5; // lowest pitch (longest)
const MIN_TINE = 0.28;

/** Wooden box with a bridge and metal tines of graded length, low to high, left to right. */
export function buildAkogo(targets: readonly Target[]): Group {
  const inner = new Group();
  const tines = targets.filter((t) => t.zone === 'tine');
  const n = tines.length;
  const wood = woodTexture();
  const woodMat = mat({ color: 0xffffff, map: wood, roughness: 0.7 });
  const unit = new BoxGeometry(1, 1, 1);

  const body = deco(inner, unit, woodMat);
  body.scale.set(BOX_W, BOX_H, BOX_D);
  body.position.y = BOX_H / 2;

  // Soundhole on top.
  const hole = deco(inner, new CylinderGeometry(0.09, 0.09, 0.01, 16), mat({ color: 0x0c0806, roughness: 1 }));
  hole.position.set(0, BOX_H + 0.004, -BOX_D * 0.18);

  // Bridge across the tines, and a hold-down bar behind it.
  const bridge = deco(inner, unit, mat({ color: 0x8a6a45, roughness: 0.8 }));
  bridge.scale.set(BOX_W * 0.9, 0.04, 0.035);
  bridge.position.set(0, BOX_H + 0.02, BOX_D * 0.1);
  const bar = deco(inner, unit, mat({ color: 0x9aa0a8, metalness: 0.8, roughness: 0.35 }));
  bar.scale.set(BOX_W * 0.9, 0.02, 0.02);
  bar.position.set(0, BOX_H + 0.045, BOX_D * 0.06);

  // Metal tines running front to back, tips overhanging the bridge toward the player.
  const grade = gradeByPitch(tines);
  const span = BOX_W * 0.82;
  const step = n > 0 ? span / n : 0;
  const tineW = Math.min(0.06, step * 0.7);
  for (let i = 0; i < n; i++) {
    const len = MAX_TINE - (MAX_TINE - MIN_TINE) * grade[i];
    const m = playable(
      inner,
      unit,
      mat({ color: 0xc8ccd2, metalness: 0.85, roughness: 0.3, glow: true }),
      tines[i],
    );
    m.scale.set(tineW, 0.015, len);
    // Back end sits under the hold-down bar; the free tip extends toward +z.
    m.position.set(-span / 2 + step * (i + 0.5), BOX_H + 0.052, BOX_D * 0.06 + len / 2 - 0.02);
  }
  return fit(inner, BOX_W, REAL_SIZE.akogo);
}
