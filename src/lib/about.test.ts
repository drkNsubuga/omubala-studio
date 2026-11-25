import { describe, it, expect } from 'vitest';
import { aboutModel, about } from './about';
import { FUTURE_INSTRUMENTS, tunings } from './instruments';

describe('aboutModel', () => {
  it('shows the consultant name when set', () => {
    const m = aboutModel({ consultant: 'Jane Doe', tbcData: [] }, tunings);
    expect(m.consultant).toBe('Jane Doe');
  });

  it('shows no consultant when unset, null, or blank', () => {
    expect(aboutModel({ consultant: null, tbcData: [] }, tunings).consultant).toBeNull();
    expect(aboutModel({ consultant: '   ', tbcData: [] }, tunings).consultant).toBeNull();
    expect(aboutModel(about, tunings).consultant).toBeNull();
  });

  it('lists all six Future_Instruments as text', () => {
    const m = aboutModel(about, tunings);
    expect(m.futureInstruments).toHaveLength(6);
    expect(m.futureInstruments).toEqual([...FUTURE_INSTRUMENTS]);
    for (const n of ['endongo', 'endingidi', 'ennanga', 'sekitulege', 'ensaasi/endege', 'agwara/amakondeere'])
      expect(m.futureInstruments).toContain(n);
  });
});
