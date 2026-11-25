import tuningsJson from '../../data/tunings.json';

export type ZoneKind =
  | 'centre'
  | 'edge'
  | 'key'
  | 'hole'
  | 'string'
  | 'tine'
  | 'pipe';

export interface Target {
  id: string; // e.g. "drum-low-centre"
  instrumentId: string; // e.g. "drum-low"
  zone: ZoneKind;
  freqHz?: number; // pitched Targets only
  label: string; // accessible label (Requirement 7.2)
  key: string; // keyboard key for Fallback_View (Requirement 7.3)
}

export interface TuningEntry {
  instrumentId: string;
  name: string;
  status: 'confirmed' | 'TBC';
  keys?: { freqHz: number; name: string }[];
}

export interface TuningError {
  instrumentId: string;
  keyCount: number;
  reason: string;
}

export interface LoadTargetsResult {
  targets: Target[];
  errors: TuningError[];
}

// Values from .kiro/steering/tech.md.
export const XYLOPHONE_MIN_KEYS = 8;
export const XYLOPHONE_MAX_KEYS = 49;

// TODO(cultural-review): all names below are TBC until reviewed.
export const INSTRUMENT_DISPLAY_NAMES = {
  drums: ['engoma', 'engalabi'],
  xylophone: ['amadinda', 'embaire'],
  flute: ['endere'],
  adungu: ['adungu'],
  akogo: ['akogo'],
  enkwanzi: ['enkwanzi'],
} as const;

// About screen list only; no Targets or Stage (Requirement 8.5).
export const FUTURE_INSTRUMENTS: readonly string[] = [
  'endongo',
  'endingidi',
  'ennanga',
  'sekitulege',
  'ensaasi/endege',
  'agwara/amakondeere',
];

/** Tuning_Data shipped in data/tunings.json (edits apply after rebuild). */
export const tunings: TuningEntry[] = (
  tuningsJson as { entries: TuningEntry[] }
).entries;

export function tbcInstrumentIds(tuning: TuningEntry[]): string[] {
  return tuning.filter((e) => e.status === 'TBC').map((e) => e.instrumentId);
}

const DRUM_IDS = ['drum-low', 'drum-mid', 'drum-high'] as const;

const KEY_BASE = [
  ...'1234567890',
  ...'qwertyuiop',
  ...'asdfghjkl',
  ...'zxcvbnm',
];
const KEY_POOL: string[] = [
  ...KEY_BASE,
  ...KEY_BASE.map((k) => `Shift+${k}`),
  ...KEY_BASE.map((k) => `Alt+${k}`),
];

function keyCountOf(entry: TuningEntry | undefined): number {
  return Array.isArray(entry?.keys) ? entry.keys.length : 0;
}

function pitched(
  entry: TuningEntry | undefined,
  instrumentId: string,
  zone: ZoneKind,
  noun: string,
): Omit<Target, 'key'>[] {
  const keys = Array.isArray(entry?.keys) ? entry.keys : [];
  return keys.map((k, i) => ({
    id: `${instrumentId}-${i + 1}`,
    instrumentId,
    zone,
    freqHz: k.freqHz,
    label: `${instrumentId} ${noun} ${i + 1}`,
  }));
}

/**
 * Pure, never throws. Xylophone with a key count outside 8..49 is omitted and
 * reported in `errors`; no substitute tuning is applied (Requirement 2.14).
 */
export function loadTargets(tuning: TuningEntry[]): LoadTargetsResult {
  const byId = new Map<string, TuningEntry>();
  for (const e of Array.isArray(tuning) ? tuning : []) {
    if (e && typeof e.instrumentId === 'string') byId.set(e.instrumentId, e);
  }

  const errors: TuningError[] = [];
  const raw: Omit<Target, 'key'>[] = [];

  for (const drum of DRUM_IDS) {
    for (const zone of ['centre', 'edge'] as const) {
      raw.push({
        id: `${drum}-${zone}`,
        instrumentId: drum,
        zone,
        label: `${drum.replace('-', ' ')} ${zone}`,
      });
    }
  }

  const xylo = byId.get('xylophone');
  const xyloCount = keyCountOf(xylo);
  if (xyloCount >= XYLOPHONE_MIN_KEYS && xyloCount <= XYLOPHONE_MAX_KEYS) {
    raw.push(...pitched(xylo, 'xylophone', 'key', 'key'));
  } else {
    errors.push({
      instrumentId: 'xylophone',
      keyCount: xyloCount,
      reason: `Invalid tuning for instrument "xylophone": ${xyloCount} keys (allowed ${XYLOPHONE_MIN_KEYS} to ${XYLOPHONE_MAX_KEYS}).`,
    });
  }

  raw.push(...pitched(byId.get('flute'), 'flute', 'hole', 'hole'));
  raw.push(...pitched(byId.get('adungu'), 'adungu', 'string', 'string'));
  raw.push(...pitched(byId.get('akogo'), 'akogo', 'tine', 'tine'));
  raw.push(...pitched(byId.get('enkwanzi'), 'enkwanzi', 'pipe', 'pipe'));

  const targets: Target[] = raw.map((t, i) => ({
    ...t,
    key: KEY_POOL[i] ?? `Key${i + 1}`,
  }));

  return { targets, errors };
}
