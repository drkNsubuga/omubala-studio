import drumsJson from '../../../data/drums.json';

/** Cap per hit: 6 oscillators per drum voice. */
export const MAX_PARTIALS = 6;

export interface DrumPartial {
  ratio: number;
  amp: number;
  decaySec: number;
}

export interface RattleParams {
  enabled: boolean;
  grains: number;
  gain: number;
  bandHz: number;
  spreadSec: number;
}

export interface DrumParams {
  drumId: string;
  status: 'TBC' | 'confirmed';
  /** Sound-design pitch, not a tuning claim. */
  fundamentalHz: number;
  partials: DrumPartial[];
  zoneSlope: { centre: number; edge: number };
  rattle?: RattleParams;
}

export type DrumParamsResult =
  | { ok: true; params: DrumParams }
  | { ok: false; drumId: string; reason: string };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Never throws. Rejects an entry with any invalid field (Req 10.9). */
export function validateDrumParams(entry: unknown): DrumParamsResult {
  let drumId = 'unknown';
  try {
    if (!isObj(entry)) return { ok: false, drumId, reason: 'entry is not an object' };
    if (typeof entry.drumId === 'string' && entry.drumId.length > 0) drumId = entry.drumId;
    const fail = (reason: string): DrumParamsResult => ({ ok: false, drumId, reason });

    if (entry.status !== 'TBC' && entry.status !== 'confirmed') return fail('invalid status');
    if (!fin(entry.fundamentalHz) || entry.fundamentalHz <= 0) {
      return fail('fundamentalHz must be a finite number > 0');
    }
    const partials = entry.partials;
    if (!Array.isArray(partials) || partials.length === 0) return fail('no partials');
    for (let i = 0; i < partials.length; i++) {
      const p: unknown = partials[i];
      if (!isObj(p)) return fail(`partial ${i} is not an object`);
      if (!fin(p.ratio) || p.ratio <= 0) return fail(`partial ${i} ratio must be > 0`);
      if (!fin(p.decaySec) || p.decaySec <= 0) return fail(`partial ${i} decaySec must be > 0`);
      if (!fin(p.amp) || p.amp < 0) return fail(`partial ${i} amp must be >= 0`);
    }
    const z = entry.zoneSlope;
    if (!isObj(z) || !fin(z.centre) || !fin(z.edge)) return fail('zoneSlope must be finite numbers');
    if (z.centre >= z.edge) return fail('zoneSlope.centre must be less than zoneSlope.edge');

    let rattle: RattleParams | undefined;
    if (entry.rattle !== undefined) {
      const r = entry.rattle;
      if (
        !isObj(r) ||
        typeof r.enabled !== 'boolean' ||
        !fin(r.grains) || r.grains < 0 ||
        !fin(r.gain) || r.gain < 0 ||
        !fin(r.bandHz) || r.bandHz <= 0 ||
        !fin(r.spreadSec) || r.spreadSec <= 0
      ) {
        return fail('invalid rattle settings');
      }
      rattle = {
        enabled: r.enabled,
        grains: Math.floor(r.grains),
        gain: r.gain,
        bandHz: r.bandHz,
        spreadSec: r.spreadSec,
      };
    }

    const params: DrumParams = {
      drumId,
      status: entry.status,
      fundamentalHz: entry.fundamentalHz,
      partials: (partials as DrumPartial[]).map((p) => ({
        ratio: p.ratio,
        amp: p.amp,
        decaySec: p.decaySec,
      })),
      zoneSlope: { centre: z.centre, edge: z.edge },
      ...(rattle ? { rattle } : {}),
    };
    return { ok: true, params };
  } catch (e) {
    return { ok: false, drumId, reason: e instanceof Error ? e.message : 'invalid entry' };
  }
}

/** Validates each entry; invalid ones are dropped and reported. */
export function loadDrumParams(json: unknown): {
  params: Map<string, DrumParams>;
  errors: { drumId: string; reason: string }[];
} {
  const params = new Map<string, DrumParams>();
  const errors: { drumId: string; reason: string }[] = [];
  const entries = isObj(json) && Array.isArray(json.entries) ? json.entries : null;
  if (!entries) {
    errors.push({ drumId: 'unknown', reason: 'missing entries array' });
    return { params, errors };
  }
  for (const e of entries) {
    const r = validateDrumParams(e);
    if (r.ok) params.set(r.params.drumId, r.params);
    else errors.push({ drumId: r.drumId, reason: r.reason });
  }
  return { params, errors };
}

/** One gain per capped partial: amp_i * exp(slope[zone] * i). Decides zone timbre. */
export function modeGains(params: DrumParams, zone: 'centre' | 'edge'): number[] {
  const slope = params.zoneSlope[zone];
  const n = Math.min(params.partials.length, MAX_PARTIALS);
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(params.partials[i].amp * Math.exp(slope * i));
  return out;
}

// TODO(cultural-review): every entry in data/drums.json is TBC (idealised membrane, not measured).
const loaded = loadDrumParams(drumsJson);
/** Valid shipped drum params by instrument id. */
export const drumParams: ReadonlyMap<string, DrumParams> = loaded.params;
/** Rejected shipped entries, for the drums picker note. */
export const drumParamErrors: readonly { drumId: string; reason: string }[] = loaded.errors;
