import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { aboutModel, about } from './about';
import { dictionary } from './i18n';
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

  it('lists all five Future_Instruments as text', () => {
    const m = aboutModel(about, tunings);
    expect(m.futureInstruments).toHaveLength(5);
    expect(m.futureInstruments).toEqual([...FUTURE_INSTRUMENTS]);
    for (const n of ['endongo', 'ennanga', 'sekitulege', 'endege', 'agwara/amakondeere'])
      expect(m.futureInstruments).toContain(n);
  });
});

describe('about credits and dancers', () => {
  const root = resolve(__dirname, '../..');

  it('credits Quaternius and both packs', () => {
    const credit = aboutModel(about, tunings).credits.find((c) => c.name === 'Quaternius');
    expect(credit).toBeDefined();
    const packs = credit!.packs.map((p) => p.name);
    expect(packs).toContain('Universal Base Characters');
    expect(packs).toContain('Universal Animation Library');
  });

  it('licence string appears in public/models/LICENSE-quaternius.txt', () => {
    const text = readFileSync(resolve(root, 'public/models/LICENSE-quaternius.txt'), 'utf8');
    for (const c of about.credits ?? []) {
      expect(c.licence.length).toBeGreaterThan(0);
      expect(text).toContain(c.licence);
      expect(c.licenceFile).toBe('models/LICENSE-quaternius.txt');
    }
  });

  it('lists the dancer garments as TBC', () => {
    const item = aboutModel(about, tunings).tbcData.find((t) => /garment/i.test(t));
    expect(item).toBeDefined();
    expect(item).toMatch(/kanzu/i);
    expect(item).toMatch(/gomesi/i);
    expect(item).toMatch(/pending cultural review/i);
  });

  it('About text does not call the dance traditional or garments authentic', () => {
    const svelte = Object.entries(dictionary.en).filter(([k]) => k.startsWith('about.')).map(([, v]) => v).join('\n');
    expect(svelte).toMatch(/not a traditional dance/i);
    expect(svelte.replace(/not a traditional dance/gi, '')).not.toMatch(/traditional dance/i);
    expect(svelte.replace(/not claimed to be authentic/gi, '')).not.toMatch(/authentic/i);
    for (const t of aboutModel(about, tunings).tbcData) {
      expect(t).not.toMatch(/\btraditional dance\b/i);
    }
  });
});

