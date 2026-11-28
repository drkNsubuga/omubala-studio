import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { edit } from './drawer';
import { DEFAULT_SETTINGS, type Settings } from '../settings';
describe('Feature: arrange-dial-notation-i18n, Property 18: Locale change touches only the locale field', () => {
  /** **Validates: Requirements 11.5** */
  it('holds', () => {
    fc.assert(fc.property(fc.constantFrom('en' as const, 'lg' as const), fc.boolean(), fc.constantFrom('off', 'lead', 'group') as fc.Arbitrary<Settings['dancers']['mode']>, (loc, singers, mode) => {
      const s: Settings = { ...DEFAULT_SETTINGS, singers, dancers: { mode, who: 'both' } };
      const n = edit.locale(s, loc);
      expect(n.locale).toBe(loc);
      expect({ ...n, locale: s.locale }).toEqual(s);
      expect(n.layout).toBe(s.layout);
    }), { numRuns: 100 });
  });
});
