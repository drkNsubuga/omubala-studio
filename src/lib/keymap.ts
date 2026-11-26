import type { Target } from './instruments';

export type Hand = 'left' | 'right';
export interface KeyAssignment {
  code: string; // KeyboardEvent.code
  hand: Hand;
}

interface Row {
  left: readonly string[];
  right: readonly string[];
}

// Four physical rows, each split into five left and five right keys.
const ROWS: readonly Row[] = [
  {
    left: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'],
    right: ['Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'],
  },
  {
    left: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT'],
    right: ['KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'],
  },
  {
    left: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG'],
    right: ['KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'],
  },
  {
    left: ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'],
    right: ['KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
  },
];

// Keyboard_Zones: disjoint row blocks per instrument, chosen by Active_Set size.
const ZONES: Record<1 | 2 | 3, readonly (readonly number[])[]> = {
  1: [[0, 1, 2, 3]],
  2: [
    [0, 1],
    [2, 3],
  ],
  3: [[0, 1], [2], [3]],
};

/**
 * Pure. instrumentTargets[i] = ordered Target ids of the i-th Active_Set
 * instrument. Surplus Targets (beyond the zone's keys) and instruments at
 * index >= 3 are absent from the result (Requirement 11.7).
 */
export function assignHandKeys(
  instrumentTargets: readonly (readonly string[])[],
  activeSetSize: number,
): Map<string, KeyAssignment> {
  const size = Math.min(3, Math.max(1, Math.trunc(activeSetSize) || 1)) as 1 | 2 | 3;
  const zones = ZONES[size];
  const out = new Map<string, KeyAssignment>();

  for (let i = 0; i < Math.min(zones.length, instrumentTargets.length); i++) {
    const rows = zones[i].map((r) => ROWS[r]);
    const left = rows.flatMap((r) => r.left);
    const right = rows.flatMap((r) => r.right);
    const ids = instrumentTargets[i];
    const n = ids.length;
    const L = left.length;
    const R = right.length;
    const lo = Math.max(0, n - R);
    const leftCount = Math.min(Math.max(Math.ceil(n / 2), lo), L, n);
    const rightCount = Math.min(n - leftCount, R);

    for (let j = 0; j < leftCount; j++) {
      if (!out.has(ids[j])) out.set(ids[j], { code: left[j], hand: 'left' });
    }
    for (let j = 0; j < rightCount; j++) {
      const id = ids[leftCount + j];
      if (!out.has(id)) out.set(id, { code: right[j], hand: 'right' });
    }
  }
  return out;
}

/** Returns new Targets with key/hand set where assigned; others unchanged (keyless). */
export function applyKeys(targets: Target[], a: Map<string, KeyAssignment>): Target[] {
  return targets.map((t) => {
    const k = a.get(t.id);
    return k ? { ...t, key: k.code, hand: k.hand } : t;
  });
}

/** 'KeyA' -> 'A', 'Digit1' -> '1', 'Semicolon' -> ';' */
export function keyLabel(code: string): string;
/** A keyless Target has no label (Requirement 11.7). */
export function keyLabel(target: Pick<Target, 'key'>): string | undefined;
export function keyLabel(arg: string | Pick<Target, 'key'>): string | undefined {
  const code = typeof arg === 'string' ? arg : arg.key;
  if (code === undefined) return undefined;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'Semicolon':
      return ';';
    case 'Comma':
      return ',';
    case 'Period':
      return '.';
    case 'Slash':
      return '/';
    default:
      return code;
  }
}

export interface KeymapCollision {
  key: string;
  targetIds: string[];
}

/** Keys that more than one Target claims; keyless Targets are ignored. */
export function findKeymapCollisions(targets: Target[]): KeymapCollision[] {
  const byKey = new Map<string, string[]>();
  for (const t of targets) {
    if (t.key === undefined) continue;
    const ids = byKey.get(t.key);
    if (ids) ids.push(t.id);
    else byKey.set(t.key, [t.id]);
  }
  return [...byKey.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([key, targetIds]) => ({ key, targetIds }));
}

export class KeymapCollisionError extends Error {
  readonly collisions: KeymapCollision[];
  constructor(collisions: KeymapCollision[]) {
    super(
      'Keymap collision: ' +
        collisions.map((c) => `${c.key} -> ${c.targetIds.join(', ')}`).join('; '),
    );
    this.name = 'KeymapCollisionError';
    this.collisions = collisions;
  }
}

/**
 * Builds code -> targetId (Requirement 7.3). Skips keyless Targets. Throws
 * KeymapCollisionError when two Targets share a key.
 */
export function buildKeymap(targets: Target[]): Map<string, string> {
  const collisions = findKeymapCollisions(targets);
  if (collisions.length > 0) throw new KeymapCollisionError(collisions);
  const map = new Map<string, string>();
  for (const t of targets) if (t.key !== undefined) map.set(t.key, t.id);
  return map;
}
