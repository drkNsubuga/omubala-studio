// Story_Script types, loader and pure checks. No fs, network or process access.

export type StoryBeat =
  | 'hook'
  | 'inspiration'
  | 'problem'
  | 'solution'
  | 'how-it-works'
  | 'kiro'
  | 'cta';

export interface Scene {
  id: string;
  beat: StoryBeat;
  voiceover: string;
  caption: string;
  shotRef: string;
  targetDurationMs: number;
  verticalEligible: boolean;
  /** Set when this Scene's caption carries a required TBC/disclosure phrase. */
  disclosure?: boolean;
  /** Hook Scene only: offset into the Scene (ms) of the frame used for the thumbnail (Requirement 12.2). */
  thumbnailTimestampMs?: number;
}

export interface StoryScript {
  scenes: Scene[];
  urls: { repo: string; live: string };
}

export const BEAT_ORDER: readonly StoryBeat[] = [
  'hook',
  'inspiration',
  'problem',
  'solution',
  'how-it-works',
  'kiro',
  'cta',
];

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function fail(msg: string): never {
  throw new Error(`Invalid Story_Script: ${msg}`);
}

function str(o: Obj, key: string, where: string): string {
  const v = o[key];
  if (typeof v !== 'string') fail(`${where}.${key} must be a string`);
  return v;
}

export function loadStoryScript(raw: unknown): StoryScript {
  if (!isObj(raw)) fail('root must be an object');
  const rawScenes = raw.scenes;
  if (!Array.isArray(rawScenes)) fail('scenes must be an array');
  const urls = raw.urls;
  if (!isObj(urls)) fail('urls must be an object');
  const repo = str(urls, 'repo', 'urls');
  const live = str(urls, 'live', 'urls');

  const scenes: Scene[] = rawScenes.map((s: unknown, i: number): Scene => {
    const where = `scenes[${i}]`;
    if (!isObj(s)) return fail(`${where} must be an object`);
    const beat = str(s, 'beat', where);
    if (!(BEAT_ORDER as readonly string[]).includes(beat)) fail(`${where}.beat "${beat}" is not a Story_Beat`);
    const dur = s.targetDurationMs;
    if (typeof dur !== 'number' || !Number.isFinite(dur) || dur <= 0) {
      fail(`${where}.targetDurationMs must be a positive number`);
    }
    if (typeof s.verticalEligible !== 'boolean') fail(`${where}.verticalEligible must be a boolean`);
    if (s.disclosure !== undefined && typeof s.disclosure !== 'boolean') {
      fail(`${where}.disclosure must be a boolean when present`);
    }
    const thumb = s.thumbnailTimestampMs;
    if (thumb !== undefined && (typeof thumb !== 'number' || !Number.isFinite(thumb) || thumb < 0)) {
      fail(`${where}.thumbnailTimestampMs must be a non-negative number when present`);
    }
    const scene: Scene = {
      id: str(s, 'id', where),
      beat: beat as StoryBeat,
      voiceover: str(s, 'voiceover', where),
      caption: str(s, 'caption', where),
      shotRef: str(s, 'shotRef', where),
      targetDurationMs: dur,
      verticalEligible: s.verticalEligible,
    };
    if (s.disclosure !== undefined) scene.disclosure = s.disclosure;
    if (thumb !== undefined) scene.thumbnailTimestampMs = thumb;
    return scene;
  });

  return { scenes, urls: { repo, live } };
}

/** Beats must appear in BEAT_ORDER sequence; a beat may span consecutive Scenes. */
export function checkBeatOrder(scenes: readonly Scene[]): { ok: true } | { ok: false; reason: string } {
  let idx = 0;
  for (const scene of scenes) {
    const pos = BEAT_ORDER.indexOf(scene.beat);
    if (pos < idx) {
      return { ok: false, reason: `Scene "${scene.id}" has beat "${scene.beat}" out of order` };
    }
    idx = pos;
  }
  return { ok: true };
}

export function checkAllBeatsPresent(
  scenes: readonly Scene[],
): { ok: true } | { ok: false; missing: StoryBeat[] } {
  const present = new Set(scenes.map((s) => s.beat));
  const missing = BEAT_ORDER.filter((b) => !present.has(b));
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

export function checkTargetDurationSum(
  scenes: readonly Scene[],
  maxMs: number = 175000,
): { ok: true } | { ok: false; totalMs: number } {
  const totalMs = scenes.reduce((a, s) => a + s.targetDurationMs, 0);
  return totalMs <= maxMs ? { ok: true } : { ok: false, totalMs };
}

export function checkVerticalEligibleSum(
  scenes: readonly Scene[],
  minMs: number = 30000,
  maxMs: number = 45000,
): { ok: true } | { ok: false; totalMs: number } {
  const totalMs = scenes.reduce((a, s) => a + (s.verticalEligible ? s.targetDurationMs : 0), 0);
  return totalMs >= minMs && totalMs <= maxMs ? { ok: true } : { ok: false, totalMs };
}

export function findMissingShotRefs(
  scenes: readonly Scene[],
  manifestShotIds: ReadonlySet<string>,
): { sceneId: string; shotRef: string }[] {
  return scenes
    .filter((s) => !manifestShotIds.has(s.shotRef))
    .map((s) => ({ sceneId: s.id, shotRef: s.shotRef }));
}
