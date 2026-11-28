import { describe, expect, it } from 'vitest';
import { DEFAULT_VIEW } from './stage/arrange';
import {
  DEFAULT_SETTINGS,
  defaultSettingsFor,
  SETTINGS_KEY,
  effectiveReducedMotion,
  loadSettings,
  parseSettings,
  saveSettings,
  serialiseSettings,
} from './settings';

describe('settings', () => {
  it('defaults match the design', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      dancers: { mode: 'lead', who: 'both' },
      singers: false,
      motion: 'system',
      locale: 'en',
      batterySaver: false,
      notation: 'letters',
      layout: { items: {}, camera: { yaw: 0, pitch: DEFAULT_VIEW.pitch, zoom: 1 } },
    });
  });

  it('a record without layout, or with a bad one, takes the default layout', () => {
    expect(parseSettings('{"locale":"lg"}').layout).toEqual(DEFAULT_SETTINGS.layout);
    expect(parseSettings('{"layout":5}').layout).toEqual(DEFAULT_SETTINGS.layout);
  });

  it('keeps a valid saved layout', () => {
    const layout = { items: { adungu: { x: 0, z: 0, rotY: 45 } }, camera: { yaw: 10, pitch: 30, zoom: 1.2 } };
    expect(parseSettings(serialiseSettings({ ...DEFAULT_SETTINGS, layout })).layout).toEqual(layout);
  });

  it('null, empty, and non-JSON give defaults', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('{nope')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('[1]')).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps valid fields and defaults invalid ones', () => {
    const s = parseSettings('{"dancers":{"mode":"group","who":"x"},"singers":"yes","motion":"reduce","extra":1}');
    expect(s.dancers).toEqual({ mode: 'group', who: 'both' });
    expect(s.singers).toBe(false); // an invalid value falls back to the default (off)
    expect(s.motion).toBe('reduce');
    expect(s).not.toHaveProperty('extra');
  });

  it('load and save survive throwing storage', () => {
    const bad = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(loadSettings(bad)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(DEFAULT_SETTINGS, bad)).not.toThrow();
  });

  it('save writes under SETTINGS_KEY and load reads it back', () => {
    const m = new Map<string, string>();
    const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    const s = { ...DEFAULT_SETTINGS, locale: 'lg' as const, batterySaver: true };
    saveSettings(s, st);
    expect(m.get(SETTINGS_KEY)).toBe(serialiseSettings(s));
    expect(loadSettings(st)).toEqual(s);
  });

  it('motion setting only adds reduction', () => {
    expect(effectiveReducedMotion(DEFAULT_SETTINGS, true)).toBe(true);
    expect(effectiveReducedMotion(DEFAULT_SETTINGS, false)).toBe(false);
    expect(effectiveReducedMotion({ ...DEFAULT_SETTINGS, motion: 'reduce' }, false)).toBe(true);
  });
});

describe('device defaults', () => {
  it('singers are off everywhere; phones also start with the dancers off', () => {
    expect(DEFAULT_SETTINGS.singers).toBe(false);
    expect(defaultSettingsFor(false).dancers.mode).toBe('lead');
    expect(defaultSettingsFor(true).dancers.mode).toBe('off');
    expect(defaultSettingsFor(true).singers).toBe(false);
  });
  it('a saved choice wins over the phone defaults', () => {
    const saved = { getItem: () => JSON.stringify({ dancers: { mode: 'group', who: 'female' }, singers: true }) };
    const s = loadSettings(saved, defaultSettingsFor(true));
    expect(s.dancers).toEqual({ mode: 'group', who: 'female' });
    expect(s.singers).toBe(true);
    expect(loadSettings({ getItem: () => null }, defaultSettingsFor(true)).dancers.mode).toBe('off');
  });
});
