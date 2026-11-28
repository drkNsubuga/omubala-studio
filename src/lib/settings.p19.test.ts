import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';
describe('Feature: arrange-dial-notation-i18n, Property 19: Locale persists across a save/load round trip', () => {
  /** **Validates: Requirements 11.6** */
  it('holds', () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    fc.assert(fc.property(fc.constantFrom('en' as const, 'lg' as const), (loc) => {
      const m = new Map<string, string>();
      const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
      saveSettings({ ...DEFAULT_SETTINGS, locale: loc }, st);
      expect(loadSettings(st).locale).toBe(loc);
    }), { numRuns: 100 });
    expect(f).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
