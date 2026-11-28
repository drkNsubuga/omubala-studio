import { BoxGeometry, CylinderGeometry, Group } from 'three';
import type { Target } from '../../instruments';
import { bananaTexture, hardwoodTexture, woodTexture } from '../textures';
import { deco, fit, gradeByPitch, mat, playable , REAL_SIZE } from './common';

// TODO(cultural-review): bar count, grading and rail layout are TBC placeholders.
const MAX_BAR_LEN = 0.9; // lowest pitch (longest)
const MIN_BAR_LEN = 0.5; // highest pitch (shortest)
const BAR_THICK = 0.05;
const TOTAL_WIDTH = 1.5;

/** Log bars of graded length lying across two rails. Bars are low to high, left to right. */
export function buildXylophone(targets: readonly Target[]): Group {
  const inner = new Group();
  const bars = targets.filter((t) => t.zone === 'key');
  const n = bars.length;
  const wood = hardwoodTexture();
  const pitch = gradeByPitch(bars);

  const pitchStep = n > 0 ? TOTAL_WIDTH / n : 0;
  const barW = Math.min(0.14, pitchStep * 0.88);
  const unit = new BoxGeometry(1, 1, 1);
  const railMat = mat({ color: 0xffffff, map: woodTexture(), roughness: 0.8 });
  const stemMat = mat({ color: 0xffffff, map: bananaTexture(), roughness: 1 });
  const railY = 0.12;

  for (let i = 0; i < n; i++) {
    const len = MAX_BAR_LEN - (MAX_BAR_LEN - MIN_BAR_LEN) * pitch[i];
    const m = playable(
      inner,
      unit,
      mat({ color: 0xffffff, map: wood, roughness: 0.6, glow: true }),
      bars[i],
    );
    m.scale.set(barW, BAR_THICK, len);
    m.position.set(-TOTAL_WIDTH / 2 + pitchStep * (i + 0.5), railY + 0.04, 0);
  }

  // Two banana-stem supports along x, one near each end of the bars, plus end stands.
  for (const z of [-0.28, 0.28]) {
    const rail = deco(inner, new CylinderGeometry(0.04, 0.04, TOTAL_WIDTH + 0.12, 12), stemMat);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, railY, z);
  }
  for (const x of [-TOTAL_WIDTH / 2 - 0.05, TOTAL_WIDTH / 2 + 0.05]) {
    const stand = deco(inner, unit, railMat);
    stand.scale.set(0.05, railY, 0.7);
    stand.position.set(x, railY / 2, 0);
  }
  return fit(inner, TOTAL_WIDTH + 0.2, REAL_SIZE.xylophone);
}
