import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { nameDisplay } from './cards';
import { dictionary, t, type Locale } from '../i18n';
describe('Feature: arrange-dial-notation-i18n, Property 20: Instrument name display matches the active locale', () => {
  /** **Validates: Requirements 13.1, 13.2** */
  it('holds', () => {
    const keys = Object.keys(dictionary.en).filter((k) => k.startsWith('instrument.') && !k.endsWith('.subtitle'));
    fc.assert(fc.property(fc.constantFrom(...keys), fc.constantFrom<Locale>('en', 'lg'), (k, loc) => {
      const d = nameDisplay((x) => t(dictionary, loc, x), k, loc);
      expect(d.primary).toBe(t(dictionary, loc, k));
      expect(d.secondary).toBe(loc === 'en' ? null : dictionary.en[k]);
    }), { numRuns: 100 });
  });
});
