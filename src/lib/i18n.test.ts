import { describe, expect, it } from 'vitest';
import i18nJson from '../../data/i18n.json';
import { t, tEn, type Dict } from './i18n';

describe('i18n data', () => {
  it('is marked TBC with a cultural-review marker', () => {
    expect(i18nJson.status).toBe('TBC');
    expect(JSON.stringify(i18nJson)).toContain('TODO(cultural-review)');
  });
});

describe('t / tEn', () => {
  const dict: Dict = { en: { a: 'A-en', b: 'B-en' }, lg: { a: 'A-lg', b: '' } };

  it('falls back lg -> en -> key', () => {
    expect(t(dict, 'lg', 'a')).toBe('A-lg');
    expect(t(dict, 'lg', 'b')).toBe('B-en');
    expect(t(dict, 'lg', 'zzz')).toBe('zzz');
  });

  it('tEn returns the English string or the key', () => {
    const first = Object.keys(i18nJson.en)[0];
    expect(tEn(first)).toBe((i18nJson.en as Record<string, string>)[first]);
    expect(tEn('no.such.key')).toBe('no.such.key');
  });
});
