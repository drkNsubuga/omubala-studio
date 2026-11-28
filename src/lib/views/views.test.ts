// Interface tests (Requirements 17.4, 17.6, 17.7, 17.8).
// @testing-library/svelte is not installed, so component logic lives in pure helpers
// (src/lib/ui/cards.ts, drawer.ts) and these tests cover them plus the component source.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ICONS } from '../icons';
import { PICKER_IDS, pickerEntries } from '../picker';
import { buildCards, labelOr, MIN_CARD_PX, MIN_CHIP_PX, noteText } from '../ui/cards';
import { DRAWER_CLOSED, edit, reduceDrawer, type DrawerState } from '../ui/drawer';
import type { Settings } from '../settings';
import { DEFAULT_LAYOUT, arrangeKeyAction, nextSelection } from '../stage/arrange';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const pickerSrc = read('./InstrumentPicker.svelte');
const drawerSrc = read('./SettingsDrawer.svelte');

const base: Settings = {
  dancers: { mode: 'lead', who: 'both' },
  singers: true,
  motion: 'system',
  locale: 'en',
  batterySaver: false,
  notation: 'letters',
  layout: DEFAULT_LAYOUT,
};

describe('Instrument cards', () => {
  const cards = buildCards(pickerEntries([], []));
  it('has exactly eight cards, one per Core_Instrument, with icon and label keys', () => {
    expect(cards.map((c) => c.id)).toEqual([...PICKER_IDS]);
    expect(cards).toHaveLength(8);
    for (const c of cards) {
      expect(c.icon).toBe(ICONS[c.id]);
      expect(c.icon.length).toBeGreaterThan(10);
      expect(c.labelKey).toBeTruthy();
      expect(c.subtitleKey).toBe(`${c.labelKey}.subtitle`);
    }
  });
  it('has no card for a Future_Instrument', () => {
    const ids = cards.map((c) => c.id as string);
    for (const f of ['endongo', 'ennanga', 'sekitulege', 'endege', 'agwara']) {
      expect(ids).not.toContain(f);
    }
  });
  it('card CSS keeps at least 72 by 72 px and the markup shows icon, name, TBC and subtitle', () => {
    expect(MIN_CARD_PX).toBe(72);
    expect(pickerSrc).toMatch(/min-width:\s*72px/);
    expect(pickerSrc).toMatch(/min-height:\s*72px/);
    expect(pickerSrc).toContain('<svg');
    expect(pickerSrc).toContain("tr('picker.tbcAbbr')");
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

describe('Chip picker (compact)', () => {
  it('chips are at least 44 by 44 px and the card grid keeps 72 px cards', () => {
    expect(MIN_CHIP_PX).toBeGreaterThanOrEqual(44);
    expect(pickerSrc).toMatch(/--chip-min:\s*{MIN_CHIP_PX}px/);
    expect(pickerSrc).toMatch(/min-width:\s*var\(--chip-min,\s*44px\)/);
    expect(pickerSrc).toMatch(/min-height:\s*var\(--chip-min,\s*44px\)/);
    expect(pickerSrc).toMatch(/min-width:\s*72px/);
    expect(pickerSrc).toMatch(/min-height:\s*72px/);
  });
  it('renders one chip per card with a TBC mark and no English subtitle', () => {
    const chipBlock = pickerSrc.slice(pickerSrc.indexOf('{#if compact}'), pickerSrc.indexOf('{:else}'));
    expect(chipBlock).toContain('class="chip"');
    expect(chipBlock).toContain('{#each cards as c');
    expect(chipBlock).toContain("tr('picker.tbcAbbr')");
    expect(chipBlock).not.toContain('subtitleKey');
    expect(buildCards(pickerEntries([], []))).toHaveLength(8);
  });
  it('hides the note line while it is empty', () => {
    expect(noteText(buildCards(pickerEntries([], [])).map((c) => ({ ...c, disabled: false, reason: undefined })), '', '')).toBe('');
    expect(pickerSrc).toMatch(/\.note:empty\s*{\s*display:\s*none/);
  });
});

describe('Arrange toolbar and keys (Stage3D)', () => {
  const stageSrc = read('./Stage3D.svelte');
  it('Arrange lives in the settings drawer with aria-pressed; the Stage has only a Done button', () => {
    const drawer = readFileSync(new URL('./SettingsDrawer.svelte', import.meta.url), 'utf8');
    expect(drawer).toContain('aria-pressed={arrange.on}');
    expect(drawer).toContain("L('arrange.toggle'");
    expect(stageSrc).not.toContain('arrange-toggle glow');
    expect(stageSrc).toContain('<ArrangeDial');
  });
  it('rotate and Reset live on the dial; stickers replace key labels; zoom assist is wired', () => {
    const dial = read('./ArrangeDial.svelte');
    expect(dial).toMatch(/min-width:\s*44px;[^}]*min-height:\s*44px/);
    expect(dial).toContain("tr('dial.' + a)");
    expect(stageSrc).not.toContain('arrange.rotateLeft');
    expect(stageSrc).not.toContain('key-label');
    expect(stageSrc).toContain('layoutLabels');
    expect(stageSrc).toContain("tr('zoomAssist.button')");
    expect(stageSrc).toMatch(/\.sticker\s*{[^}]*pointer-events:\s*none/);
  });
  it('Escape turns Arrange off and Tab past the last instrument is not prevented', () => {
    expect(arrangeKeyAction('Escape', false)).toEqual({ type: 'exit' });
    expect(nextSelection(['drums', 'flute'], 'flute', 1)).toBe('leave');
    expect(nextSelection(['drums', 'flute'], 'drums', -1)).toBe('leave');
    expect(stageSrc).toMatch(/a\.type === 'exit'\)\s*{\s*e\.preventDefault\(\);\s*arranging = false/);
    // the 'leave' branch returns before the shared preventDefault
    expect(stageSrc).toMatch(/=== 'leave'\)\s*{[^}]*return;[^}]*}[\s\S]*?e\.preventDefault\(\)/);
  });
  it('the Stage region is a focusable group and target buttons ignore play while arranging', () => {
    expect(stageSrc).toMatch(/role="group"[\s\S]*?tabindex="0"[\s\S]*?onkeydown=\{regionKey\}/);
    expect(stageSrc).toMatch(/function keydown\([^)]*\)\s*{\s*if \(arranging\) return;/);
    expect(stageSrc).toMatch(/function keyup\([^)]*\)\s*{\s*if \(arranging\) return;/);
    expect(stageSrc).toContain('aria-live="polite"');
  });
});
