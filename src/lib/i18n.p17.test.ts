import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { dictionary, t, type Locale } from './i18n';

// Feature: omuziki-studio, Property 17: Every dictionary key resolves to a non-empty string
describe('Property 17: dictionary keys resolve to non-empty strings', () => {
  const keys = Object.keys(dictionary.en);
  const locales: Locale[] = ['en', 'lg'];

  it('English dictionary is not empty', () => {
    expect(keys.length).toBeGreaterThan(0);
  });

  it('t() returns a non-empty string for every key and locale', () => {
    // **Validates: Requirements 7.1**
    fc.assert(
      fc.property(fc.constantFrom(...keys), fc.constantFrom(...locales), (key, locale) => {
        const out = t(dictionary, locale, key);
        expect(typeof out).toBe('string');
        expect(out.length).toBeGreaterThan(0);
      }),
      { numRuns: 100 },
    );
  });

  it('falls back to English when the locale entry is absent', () => {
    // **Validates: Requirements 7.1**
    fc.assert(
      fc.property(fc.constantFrom(...keys), (key) => {
        const sparse = { en: dictionary.en, lg: {} };
        expect(t(sparse, 'lg', key)).toBe(dictionary.en[key]);
      }),
      { numRuns: 100 },
    );
  });
});
