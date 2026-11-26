import { describe, expect, it } from 'vitest';
import { loadTargets, tunings, FUTURE_INSTRUMENTS, type TuningEntry } from './instruments';
import {
  PICKER_IDS,
  firstEnabled,
  pickerEntries,
  targetsForPicker,
  toggleActive,
  type PickerId,
} from './picker';

describe('picker', () => {
  const ok = loadTargets(tunings);

  it('offers exactly the eight Core_Instruments and no Future_Instruments', () => {
    const entries = pickerEntries(ok.targets, ok.errors);
    expect(entries.map((e) => e.id)).toEqual([...PICKER_IDS]);
    expect(entries).toHaveLength(8);
    for (const f of FUTURE_INSTRUMENTS) {
      expect(entries.some((e) => e.id === (f as string))).toBe(false);
    }
  });

  it('groups the drums and filters targets per instrument from the shared list', () => {
    const drums = targetsForPicker(ok.targets, 'drums');
    expect(new Set(drums.map((t) => t.instrumentId))).toEqual(
      new Set(['drum-low', 'drum-mid', 'drum-high', 'drum-engalabi']),
    );
    expect(targetsForPicker(ok.targets, 'flute').every((t) => t.instrumentId === 'flute')).toBe(true);
  });

  it('starts with a one-instrument Active_Set and cannot toggle a disabled xylophone on', () => {
    const bad: TuningEntry[] = tunings.map((e) =>
      e.instrumentId === 'xylophone' ? { ...e, keys: e.keys?.slice(0, 3) } : e,
    );
    const r = loadTargets(bad);
    const entries = pickerEntries(r.targets, r.errors);
    const active: PickerId[] = [firstEnabled(entries)];
    expect(active).toHaveLength(1);
    // App ignores disabled entries before calling toggleActive.
    const disabled = entries.find((e) => e.id === 'xylophone')!.disabled;
    expect(disabled).toBe(true);
    const next = disabled ? { set: active } : toggleActive(active, 'xylophone');
    expect(next.set).toEqual(['drums']);
    expect(toggleActive(['drums'], 'flute').set).toEqual(['drums', 'flute']);
  });

  it('disables the xylophone with the error reason and keeps the other seven enabled', () => {
    const bad: TuningEntry[] = tunings.map((e) =>
      e.instrumentId === 'xylophone' ? { ...e, keys: e.keys?.slice(0, 3) } : e,
    );
    const r = loadTargets(bad);
    const entries = pickerEntries(r.targets, r.errors);
    const xylo = entries.find((e) => e.id === 'xylophone')!;
    expect(xylo.disabled).toBe(true);
    expect(xylo.reason).toBe(r.errors[0].reason);
    expect(entries.filter((e) => !e.disabled)).toHaveLength(7);
    expect(targetsForPicker(r.targets, 'xylophone')).toEqual([]);
    expect(firstEnabled(entries)).toBe('drums');
  });
});
