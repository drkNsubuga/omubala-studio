import { BoxGeometry, CylinderGeometry, Group } from 'three';
import type { Target } from '../../instruments';
import { cowhideTexture, woodTexture } from '../textures';
import { deco, fit, mat, playable , REAL_SIZE } from './common';

// TODO(cultural-review): body size, neck length and string layout are TBC placeholders.
const NECK = 1.2;
const BODY_R = 0.13;
const BODY_LEN = 0.3;

/** Tube body with a skin face, a long neck and one string; finger positions run along the neck. */
export function buildEndingidi(targets: readonly Target[]): Group {
  const inner = new Group();
  const spots = targets.filter((t) => t.zone === 'finger');
  const n = spots.length;
  const wood = woodTexture();
  const woodMat = mat({ color: 0xffffff, map: wood, roughness: 0.7 });
  // Resonator tube on the left, lying along x.
  const body = deco(inner, new CylinderGeometry(BODY_R, BODY_R, BODY_LEN, 20), woodMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(-NECK / 2 - BODY_LEN / 2 + 0.05, 0.2, 0);
  const skin = deco(inner, new CylinderGeometry(BODY_R * 0.92, BODY_R * 0.92, 0.012, 20), mat({ color: 0xffffff, map: cowhideTexture(), roughness: 0.9 }));
  skin.rotation.z = Math.PI / 2;
  skin.position.set(-NECK / 2 + 0.05 + 0.002, 0.2, 0);
  // Hide fixed to the tube with small wooden pegs around the rim.
  const peg = new CylinderGeometry(0.008, 0.008, 0.03, 6);
  const pegMat = mat({ color: 0x3a2a1c, roughness: 0.7 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const p = deco(inner, peg, pegMat);
    p.rotation.z = Math.PI / 2;
    p.position.set(-NECK / 2 + 0.05 + 0.01, 0.2 + Math.cos(a) * BODY_R * 0.97, Math.sin(a) * BODY_R * 0.97);
  }
  // Neck rod.
  const neck = deco(inner, new BoxGeometry(NECK, 0.04, 0.05), woodMat);
  neck.position.set(0.05, 0.2, 0);
  // One string above the neck.
  const string = deco(inner, new BoxGeometry(NECK, 0.006, 0.006), mat({ color: 0xe8e2d0, roughness: 0.4 }));
  string.position.set(0.05, 0.245, 0);
  // Finger positions: pads along the neck, low pitch near the body.
  const span = NECK * 0.8;
  const step = n > 1 ? span / (n - 1) : 0;
  const pad = new CylinderGeometry(0.05, 0.05, 0.03, 14);
  for (let i = 0; i < n; i++) {
    const m = playable(inner, pad, mat({ color: 0x3a2a1a, map: wood, roughness: 0.7, glow: true }), spots[i]);
    m.position.set(0.05 - span / 2 + step * i, 0.2 + 0.035, 0);
  }
  // Held upright at a slant (about 65 degrees), so it is taller than wide like a real fiddle. TBC.
  inner.rotation.z = (65 * Math.PI) / 180;
  return fit(inner, NECK + BODY_LEN, REAL_SIZE.endingidi);
}
