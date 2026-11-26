import { describe, it, expect } from 'vitest';
import {
  loadTargets,
  tunings,
  INSTRUMENT_DISPLAY_NAMES,
  XYLOPHONE_MIN_KEYS,
  XYLOPHONE_MAX_KEYS,
} from './instruments';

describe('shipped data/tunings.json', () => {
  it('loads without errors', () => {
    expect(loadTargets(tunings).errors).toEqual([]);
  });

  it('xylophone key count is within 8..49', () => {
    const n = tunings.find((e) => e.instrumentId === 'xylophone')!.keys!.length;
    expect(n).toBeGreaterThanOrEqual(XYLOPHONE_MIN_KEYS);
    expect(n).toBeLessThanOrEqual(XYLOPHONE_MAX_KEYS);
  });

  it('has all six Core_Instruments', () => {
    const ids = new Set(tunings.map((e) => e.instrumentId));
    for (const id of ['drum-low', 'drum-mid', 'drum-high', 'xylophone', 'flute', 'adungu', 'akogo', 'enkwanzi'])
      expect(ids.has(id)).toBe(true);
    const targetIds = new Set(loadTargets(tunings).targets.map((t) => t.instrumentId));
    for (const id of ['xylophone', 'flute', 'adungu', 'akogo', 'enkwanzi']) expect(targetIds.has(id)).toBe(true);
  });

  it('has the required Target kinds per instrument', () => {
    const { targets } = loadTargets(tunings);
    const of = (id: string) => targets.filter((t) => t.instrumentId === id);
    const drums = new Set(targets.filter((t) => t.instrumentId.startsWith('drum-')).map((t) => t.instrumentId));
    expect([...drums].sort()).toEqual(['drum-engalabi', 'drum-high', 'drum-low', 'drum-mid']);
    expect(of('flute').length).toBeGreaterThan(0);
    expect(of('flute').every((t) => t.zone === 'hole')).toBe(true);
    expect(of('adungu').length).toBeGreaterThan(0);
    expect(of('adungu').every((t) => t.zone === 'string')).toBe(true);
    expect(of('akogo').length).toBeGreaterThan(0);
    expect(of('akogo').every((t) => t.zone === 'tine')).toBe(true);
    expect(of('enkwanzi').length).toBeGreaterThan(0);
    expect(of('enkwanzi').every((t) => t.zone === 'pipe')).toBe(true);
  });

  it('every entry is status TBC', () => {
    for (const e of tunings) expect(e.status).toBe('TBC');
  });

  it('exposes the required display names', () => {
    expect(INSTRUMENT_DISPLAY_NAMES.drums).toEqual(['engoma', 'engalabi']);
    expect(INSTRUMENT_DISPLAY_NAMES.xylophone).toEqual(['amadinda', 'embaire']);
    expect(INSTRUMENT_DISPLAY_NAMES.flute).toEqual(['endere']);
    expect(INSTRUMENT_DISPLAY_NAMES.adungu).toEqual(['adungu']);
    expect(INSTRUMENT_DISPLAY_NAMES.akogo).toEqual(['akogo']);
    expect(INSTRUMENT_DISPLAY_NAMES.enkwanzi).toEqual(['enkwanzi']);
  });
});
