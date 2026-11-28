// Feature: omuziki-studio, Property 39: Settings round-trip and fall back to defaults
// **Validates: Requirements 15.5**
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings, serialiseSettings, type Settings } from './settings';

const settingsArb: fc.Arbitrary<Settings> = fc.record({
  dancers: fc.record({
    mode: fc.constantFrom('off', 'lead', 'group'),
    who: fc.constantFrom('both', 'male', 'female'),
  }),
  singers: fc.boolean(),
  motion: fc.constantFrom('system', 'reduce'),
  locale: fc.constantFrom('en', 'lg'),
  batterySaver: fc.boolean(),
  notation: fc.constantFrom('off', 'letters', 'solfege', 'both', 'numbers', 'sargam'),
  layout: fc.record({
    items: fc.record(
      { adungu: fc.record({ x: fc.constant(0), z: fc.constant(0), rotY: fc.integer({ min: -11, max: 12 }).map((n) => n * 15) }) },
      { requiredKeys: [] },
    ),
    camera: fc.record({
      yaw: fc.integer({ min: -60, max: 60 }),
      pitch: fc.integer({ min: 12, max: 60 }),
      zoom: fc.constantFrom(0.6, 1, 1.25, 1.6),
    }),
  }),
});

describe('Property 39: Settings round-trip and fall back to defaults', () => {
  it('parse(serialise(s)) equals s', () => {
    fc.assert(
      fc.property(settingsArb, (s) => {
        expect(parseSettings(serialiseSettings(s))).toEqual(s);
      }),
      { numRuns: 100 },
    );
  });

  it('never throws on arbitrary strings and returns a fully valid Settings', () => {
    fc.assert(
      fc.property(fc.string(), (raw) => {
        const s = parseSettings(raw);
        expect(['off', 'lead', 'group']).toContain(s.dancers.mode);
        expect(['both', 'male', 'female']).toContain(s.dancers.who);
        expect(['system', 'reduce']).toContain(s.motion);
        expect(['en', 'lg']).toContain(s.locale);
        expect(typeof s.singers).toBe('boolean');
        expect(typeof s.batterySaver).toBe('boolean');
      }),
      { numRuns: 100 },
    );
  });

  it('keeps valid fields and defaults the corrupted ones', () => {
    fc.assert(
      fc.property(settingsArb, fc.jsonValue(), (s, junk) => {
        // Corrupt `motion` and `locale` with values outside the allowed sets.
        const bad = { ...s, motion: { junk }, locale: 'zz-invalid' };
        const out = parseSettings(JSON.stringify(bad));
        expect(out.motion).toBe(DEFAULT_SETTINGS.motion);
        expect(out.locale).toBe(DEFAULT_SETTINGS.locale);
        expect(out.dancers).toEqual(s.dancers);
        expect(out.singers).toBe(s.singers);
        expect(out.batterySaver).toBe(s.batterySaver);
      }),
      { numRuns: 100 },
    );
  });
});
