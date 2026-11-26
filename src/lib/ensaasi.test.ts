import { describe, it, expect } from 'vitest';
import { loadTargets, tunings } from './instruments';
import { PICKER_IDS, targetsForPicker } from './picker';
import { parseLayout, serialiseLayout, DANCER_LIMIT } from './stage/arrange';
describe('ensaasi and dancer layout', () => {
  it('ensaasi has shaker Targets with a band centre and is in the picker', () => {
    const { targets } = loadTargets(tunings);
    const s = targetsForPicker(targets, 'ensaasi');
    expect(PICKER_IDS).toContain('ensaasi');
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((t) => t.zone === 'shaker' && typeof t.freqHz === 'number')).toBe(true);
    expect(tunings.find((e) => e.instrumentId === 'ensaasi')?.status).toBe('TBC');
  });
  it('dancer positions round trip, clamp, and drop bad keys', () => {
    const l = parseLayout({ dancers: { 'male-0': { x: 1, z: -2 }, 'female-1': { x: 99, z: -99 }, bad: { x: 0, z: 0 }, 'male-2': { x: 'a', z: 0 } } });
    expect(l.dancers).toEqual({ 'male-0': { x: 1, z: -2 }, 'female-1': { x: DANCER_LIMIT.maxX, z: DANCER_LIMIT.minZ } });
    expect(parseLayout(JSON.parse(serialiseLayout(l)))).toEqual(l);
    expect(parseLayout({}).dancers).toBeUndefined();
  });
});
