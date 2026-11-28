import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { dictionary } from './i18n';
const tokens = (s: string) => new Set(s.match(/\{[^}]+\}/g) ?? []);
describe('Feature: arrange-dial-notation-i18n, Property 17: Every English dictionary key has a non-empty Luganda value with matching placeholders', () => {
  /** **Validates: Requirements 12.1, 12.4, 12.5, 17.4** */
  it('holds', () => {
    fc.assert(fc.property(fc.constantFrom(...Object.keys(dictionary.en)), (k) => {
      const lg = dictionary.lg[k];
      expect(typeof lg === 'string' && lg.length > 0, k).toBe(true);
      expect([...tokens(lg)].sort()).toEqual([...tokens(dictionary.en[k])].sort());
    }), { numRuns: 300 });
  });
});
