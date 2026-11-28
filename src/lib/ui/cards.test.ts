import { describe, it, expect } from 'vitest';
import { nameDisplay } from './cards';
import { dictionary, t } from '../i18n';
describe('nameDisplay', () => {
  it('en gives one name; lg gives local name over English', () => {
    expect(nameDisplay((k) => t(dictionary, 'en', k), 'instrument.flute', 'en')).toEqual({ primary: dictionary.en['instrument.flute'], secondary: null });
    const lg = nameDisplay((k) => t(dictionary, 'lg', k), 'instrument.flute', 'lg');
    expect(lg.primary).toBe(t(dictionary, 'lg', 'instrument.flute'));
    expect(lg.secondary).toBe(dictionary.en['instrument.flute']);
  });
});
