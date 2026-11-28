// Shot_Manifest types and pure status/eligibility functions.
// No file system access here: callers pass an `exists` predicate.

export type ShotStatus = 'present' | 'missing';

export interface ShotEntry {
  id: string;
  kind: 'automated' | 'manual';
  path: string;
  durationMs: number;
  status: ShotStatus;
  /** Manual_Shot only (Requirement 6.1). */
  instructions?: string;
  /** Automated_Shot audio-alignment data (Requirement 7.6). */
  keyPressTimestampsMs?: number[];
}

/** Text shown on the placeholder card for a missing Manual_Shot (Requirement 6.3). */
export const SHOT_PENDING_TEXT = 'Shot pending';

/** Directory that holds author-supplied Manual_Shot files. */
export const MANUAL_SHOT_DIR = 'assets-src/manual';

/**
 * Manual_Shot definitions (Requirement 6.1). Status starts as 'missing' and is
 * resolved against the file system by `resolveManualShotStatus`.
 * Stills use durationMs 0 since they have no playback length.
 */
export const MANUAL_SHOTS: readonly ShotEntry[] = [
  {
    id: 'screenshot-stage-phone',
    kind: 'manual',
    path: `${MANUAL_SHOT_DIR}/screenshot-stage-phone.png`,
    durationMs: 0,
    status: 'missing',
    instructions:
      'Open the app on a phone (portrait, about 1080 x 1920). Show the 3D Stage with three instruments and dancers, then take a screenshot.',
  },
  {
    id: 'banner',
    kind: 'manual',
    path: `${MANUAL_SHOT_DIR}/banner.png`,
    durationMs: 0,
    status: 'missing',
    instructions:
      'Create a title card with the logo and "Omubala Studio" at 1280 x 640 and save it as a PNG.',
  },
];

/** A Manual_Shot is 'present' iff its file exists (Requirement 6.2). */
export function resolveManualShotStatus(
  entry: ShotEntry,
  exists: (path: string) => boolean,
): ShotStatus {
  return exists(entry.path) ? 'present' : 'missing';
}

/**
 * In release mode, any missing Shot fails the build (Requirement 6.4).
 * Outside release mode the result is always ok.
 */
export function checkReleaseReady(
  entries: readonly ShotEntry[],
  isRelease: boolean,
): { ok: true } | { ok: false; missing: string[] } {
  if (!isRelease) return { ok: true };
  const missing = entries.filter((e) => e.status === 'missing').map((e) => e.id);
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}
