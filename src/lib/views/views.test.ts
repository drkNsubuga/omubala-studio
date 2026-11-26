// Interface tests (Requirements 17.4, 17.6, 17.7, 17.8).
// @testing-library/svelte is not installed, so component logic lives in pure helpers
// (src/lib/ui/cards.ts, drawer.ts) and these tests cover them plus the component source.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ICONS } from '../icons';
import { PICKER_IDS, pickerEntries } from '../picker';
import { buildCards, labelOr, MIN_CARD_PX } from '../ui/cards';
import { DRAWER_CLOSED, edit, reduceDrawer, type DrawerState } from '../ui/drawer';
import type { Settings } from '../settings';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const pickerSrc = read('./InstrumentPicker.svelte');
const drawerSrc = read('./SettingsDrawer.svelte');

const base: Settings = {
  dancers: { mode: 'lead', who: 'both' },
  singers: true,
  motion: 'system',
  locale: 'en',
  batterySaver: false,
};

describe('Instrument cards', () => {
  const cards = buildCards(pickerEntries([], []));
  it('has exactly six cards, one per Core_Instrument, with icon and label keys', () => {
    expect(cards.map((c) => c.id)).toEqual([...PICKER_IDS]);
    expect(cards).toHaveLength(6);
    for (const c of cards) {
      expect(c.icon).toBe(ICONS[c.id]);
      expect(c.icon.length).toBeGreaterThan(10);
      expect(c.labelKey).toBeTruthy();
      expect(c.subtitleKey).toBe(`${c.labelKey}.subtitle`);
    }
  });
  it('has no card for a Future_Instrument', () => {
    const ids = cards.map((c) => c.id as string);
    for (const f of ['endongo', 'endingidi', 'ennanga', 'sekitulege', 'ensaasi', 'agwara']) {
      expect(ids).not.toContain(f);
    }
  });
  it('card CSS keeps at least 72 by 72 px and the markup shows icon, name, TBC and subtitle', () => {
    expect(MIN_CARD_PX).toBe(72);
    expect(pickerSrc).toMatch(/min-width:\s*72px/);
    expect(pickerSrc).toMatch(/min-height:\s*72px/);
    expect(pickerSrc).toContain('<svg');
    expect(pickerSrc).toContain('TBC');
    expect(pickerSrc).toContain('c.subtitleKey');
  });
  it('removes the transition under reduced motion', () => {
    expect(pickerSrc).toMatch(/\.still \.card\s*{\s*transition:\s*none/);
    expect(pickerSrc).toMatch(/prefers-reduced-motion: reduce\)\s*{\s*\.card\s*{\s*transition:\s*none/);
  });
  it('labelOr falls back when the key is missing', () => {
    expect(labelOr((k) => k, 'settings.title', 'Settings')).toBe('Settings');
    expect(labelOr(() => '', 'x', 'Fallback')).toBe('Fallback');
    expect(labelOr(() => 'Mipangilio', 'x', 'Fallback')).toBe('Mipangilio');
  });
});

describe('Settings drawer state machine', () => {
  const open: DrawerState = reduceDrawer({ ...DRAWER_CLOSED }, 'button');
  it('opens on the button and moves focus into the panel', () => {
    expect(open).toEqual({ open: true, focus: 'panel' });
  });
  it('closes on Escape, a second tap, and an outside tap, returning focus to the button', () => {
    for (const ev of ['escape', 'button', 'outside'] as const) {
      expect(reduceDrawer(open, ev)).toEqual({ open: false, focus: 'button' });
    }
  });
  it('stays open on a tap inside, and ignores Escape or outside taps while closed', () => {
    expect(reduceDrawer(open, 'inside')).toBe(open);
    expect(reduceDrawer(DRAWER_CLOSED, 'escape')).toBe(DRAWER_CLOSED);
    expect(reduceDrawer(DRAWER_CLOSED, 'outside')).toBe(DRAWER_CLOSED);
  });
});

describe('Settings drawer controls', () => {
  it('each edit yields the matching Settings value without mutating the input', () => {
    const snapshot = JSON.stringify(base);
    expect(edit.dancerMode(base, 'group').dancers).toEqual({ mode: 'group', who: 'both' });
    expect(edit.dancerMode(base, 'off').dancers.mode).toBe('off');
    expect(edit.dancerWho(base, 'female').dancers).toEqual({ mode: 'lead', who: 'female' });
    expect(edit.singers(base, false).singers).toBe(false);
    expect(edit.motion(base, 'reduce').motion).toBe('reduce');
    expect(edit.locale(base, 'lg').locale).toBe('lg');
    expect(edit.batterySaver(base, true).batterySaver).toBe(true);
    expect(JSON.stringify(base)).toBe(snapshot);
  });
  it('drawer source wires every control to onChange, is labelled, and has 44 px controls', () => {
    for (const fn of ['dancerMode', 'dancerWho', 'singers', 'motion', 'locale', 'batterySaver']) {
      expect(drawerSrc).toContain(`edit.${fn}(`);
    }
    expect(drawerSrc).toContain('role="dialog"');
    expect(drawerSrc).toContain('aria-labelledby="settings-title"');
    expect(drawerSrc.match(/min-height:\s*44px/g)?.length).toBeGreaterThanOrEqual(2);
    expect(drawerSrc).toMatch(/width:\s*44px/);
  });
  it('has no slide animation under reduced motion', () => {
    expect(drawerSrc).toMatch(/\.still \.panel\s*{\s*animation:\s*none/);
    expect(drawerSrc).toMatch(/prefers-reduced-motion: reduce\)\s*{\s*\.panel\s*{\s*animation:\s*none/);
  });
});
