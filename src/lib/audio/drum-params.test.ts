import { describe, it, expect } from 'vitest';
import drumsJson from '../../../data/drums.json';
import { loadDrumParams, modeGains, drumParamErrors, drumParams } from './drum-params';

const { params, errors } = loadDrumParams(drumsJson);
const maxDecay = (id: string) => Math.max(...params.get(id)!.partials.map((p) => p.decaySec));
const highShare = (id: string) => {
  const g = modeGains(params.get(id)!, 'edge');
  return g.slice(1).reduce((a, b) => a + b, 0) / g.reduce((a, b) => a + b, 0);
};
const engoma = ['drum-low', 'drum-mid', 'drum-high'];

describe('data/drums.json', () => {
  it('has four valid entries, all status TBC', () => {
    expect(errors).toEqual([]);
    expect(drumParamErrors).toEqual([]);
    expect(drumParams.size).toBe(4);
    expect([...params.keys()].sort()).toEqual(['drum-engalabi', ...engoma].sort());
    for (const p of params.values()) expect(p.status).toBe('TBC');
  });

  it('engalabi has higher pitch, brighter edge mix and longer decay than each engoma', () => {
    const eng = params.get('drum-engalabi')!;
    for (const id of engoma) {
      expect(eng.fundamentalHz).toBeGreaterThan(params.get(id)!.fundamentalHz);
      expect(highShare('drum-engalabi')).toBeGreaterThan(highShare(id));
      expect(maxDecay('drum-engalabi')).toBeGreaterThan(maxDecay(id));
    }
  });

  it('engoma have rattle, engalabi does not', () => {
    for (const id of engoma) expect(params.get(id)!.rattle?.enabled).toBe(true);
    expect(params.get('drum-engalabi')!.rattle).toBeUndefined();
  });
});
