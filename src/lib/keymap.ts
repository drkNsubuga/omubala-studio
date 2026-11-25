import type { Target } from './instruments';

export interface KeymapCollision {
  key: string;
  targetIds: string[];
}

/** Keys that more than one Target claims, with the ids of every claimant. */
export function findKeymapCollisions(targets: Target[]): KeymapCollision[] {
  const byKey = new Map<string, string[]>();
  for (const t of targets) {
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
 * Builds key -> targetId (Requirement 7.3). Throws KeymapCollisionError
 * when two Targets share a key, rather than silently dropping one.
 */
export function buildKeymap(targets: Target[]): Map<string, string> {
  const collisions = findKeymapCollisions(targets);
  if (collisions.length > 0) throw new KeymapCollisionError(collisions);
  return new Map(targets.map((t) => [t.key, t.id]));
}
