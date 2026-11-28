import { BoxGeometry, CylinderGeometry, Group } from 'three';
import type { Target } from '../../instruments';
import { bambooTexture } from '../textures';
import { deco, fit, gradeByPitch, mat, playable , REAL_SIZE } from './common';

// TODO(cultural-review): pipe count, lengths, and lashing are TBC placeholders.
const MAX_LEN = 1.1; // lowest pitch
const MIN_LEN = 0.55; // highest pitch
const PIPE_R = 0.065;
const SPACING = 0.16;

/** Bundle of graded cane pipes standing side by side, lashed together, low to high. */
export function buildEnkwanzi(targets: readonly Target[]): Group {
  const inner = new Group();
  const pipes = targets.filter((t) => t.zone === 'pipe');
  const n = pipes.length;
  const cane = bambooTexture();
  const grade = gradeByPitch(pipes);
  const width = Math.max(0.2, n * SPACING);
  const x0 = -width / 2 + SPACING / 2;

  for (let i = 0; i < n; i++) {
    const len = MAX_LEN - (MAX_LEN - MIN_LEN) * grade[i];
    const m = playable(
      inner,
      new CylinderGeometry(PIPE_R, PIPE_R, len, 12),
      mat({ color: 0xffffff, map: cane, roughness: 0.55, glow: true }),
      pipes[i],
    );
    m.position.set(x0 + i * SPACING, len / 2 + 0.05, 0);
    // Dark open mouth at the top of each pipe.
    const mouth = deco(
      inner,
      new CylinderGeometry(PIPE_R * 0.6, PIPE_R * 0.6, 0.01, 10),
      mat({ color: 0x120c06, roughness: 1 }),
    );
    mouth.position.set(m.position.x, len + 0.051, 0);
  }

  // Two lashing bands across the bundle.
  const bandGeo = new BoxGeometry(width + 0.02, 0.05, PIPE_R * 2 + 0.03);
  const bandMat = mat({ color: 0x6b4a2a, roughness: 1 });
  for (const y of [0.3, 0.55]) {
    const b = deco(inner, bandGeo, bandMat);
    b.position.set(0, y, 0);
  }
  return fit(inner, width, REAL_SIZE.enkwanzi);
}
