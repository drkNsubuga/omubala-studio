import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, Vector2 } from 'three';
import type { Target } from '../../instruments';
import { hideTexture, stringTexture, woodTexture } from '../textures';
import { deco, fit, mat, playable } from './common';

// TODO(cultural-review): bowl shape, neck arch, string count and spacing are TBC placeholders.
const BODY_Y = 0.12; // bowl rests on a short base
const BOWL_H = 0.3;
const BOWL_R = 0.35;
const BOWL_SX = 1.7; // stretch the round bowl into a boat shape along x
const BOWL_SZ = 0.8;
const TOP = BODY_Y + BOWL_H; // soundboard height
const NECK_SEGMENTS = 8;

type P = { x: number; y: number };

// Quadratic Bezier for the arched neck: rises from the right end, curves over to the left.
const P0: P = { x: 0.5, y: TOP };
const P1: P = { x: 0.9, y: TOP + 1.0 };
const P2: P = { x: -0.15, y: TOP + 0.9 };

function neckAt(t: number): P {
  const u = 1 - t;
  return {
    x: u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x,
    y: u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y,
  };
}

/** Boat-shaped bowl resonator, hide soundboard, arched neck, and strings from neck to soundboard. */
export function buildAdungu(targets: readonly Target[]): Group {
  const inner = new Group();
  const strings = targets.filter((t) => t.zone === 'string');
  const n = strings.length;
  const wood = woodTexture();
  const woodMat = mat({ color: 0xffffff, map: wood, roughness: 0.7 });

  // Bowl: lathe profile curving out to the rim, then stretched into a boat.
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
    mat({ color: 0xffffff, map: hideTexture(), roughness: 0.9 }),
  );
  board.scale.set(BOWL_SX, 1, BOWL_SZ);
  board.position.y = TOP + 0.01;

  const base = deco(inner, new BoxGeometry(0.5, BODY_Y, 0.3), woodMat);
  base.position.y = BODY_Y / 2;

  // Arched neck from short box segments along the curve.
  const seg = new BoxGeometry(1, 0.06, 0.06);
  for (let i = 0; i < NECK_SEGMENTS; i++) {
    const a = neckAt(i / NECK_SEGMENTS);
    const b = neckAt((i + 1) / NECK_SEGMENTS);
    const m = deco(inner, seg, woodMat);
    m.scale.x = Math.hypot(b.x - a.x, b.y - a.y) * 1.04;
    m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
    m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
  }

  // Strings: longest (lowest pitch) at the far end, fanning toward the body.
  const stringGeo = new BoxGeometry(1, 0.035, 0.035);
  const sTex = stringTexture();
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0.5;
    const a = neckAt(0.95 - 0.55 * f);
    const b: P = { x: -0.45 + 0.8 * f, y: TOP + 0.02 };
    const m = playable(
      inner,
      stringGeo,
      mat({ color: 0xffffff, map: sTex, roughness: 0.6, glow: true }),
      strings[i],
    );
    m.scale.x = Math.hypot(b.x - a.x, b.y - a.y);
    m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
    m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
  }
  return fit(inner, 1.6);
}
