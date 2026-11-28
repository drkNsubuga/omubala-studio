import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dictionary } from '../i18n';
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const FILES = ['Learn', 'About', 'SettingsDrawer', 'RecordBar', 'TakePanel', 'LoopPanel', 'Stage3D', 'TapToStart', 'FallbackView', 'GhostDancer', 'InstrumentPicker', 'ArrangeDial', 'SongPanel'].map((n) => `./${n}.svelte`).concat('../../App.svelte');
/** Markup only: drop <script>, <style> and {...} expressions, then look for English words between tags. */
function markupText(src: string): string[] {
  const m = src.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  let noExpr = m;
  for (let prev = ''; prev !== noExpr; ) {
    prev = noExpr;
    noExpr = noExpr.replace(/\{[^{}]*\}/g, ' ');
  }
  const texts = [...noExpr.matchAll(/>([^<>]+)</g)].map((x) => x[1].trim()).filter((s) => /[A-Za-z]{3,}/.test(s));
  const attrs = [...noExpr.matchAll(/(?:aria-label|title|placeholder|alt)="([^"]*[A-Za-z]{3,}[^"]*)"/g)].map((x) => x[1]);
  return [...texts, ...attrs];
}
describe('no hardcoded user-visible English (Requirement 11.4)', () => {
  for (const f of FILES) {
    it(f, () => {
      expect(markupText(read(f))).toEqual([]);
    });
  }
  it('every tr(key) literal exists in en', () => {
    const missing: string[] = [];
    for (const f of FILES) for (const m of read(f).matchAll(/\btr\(\s*'([a-zA-Z0-9_.-]+)'\s*\)/g)) if (!(m[1] in dictionary.en)) missing.push(`${f}: ${m[1]}`);
    expect(missing).toEqual([]);
  });
  it('App sets <html lang> from the locale; picker gets the locale', () => {
    const app = read('../../App.svelte');
    expect(app).toContain('document.documentElement.lang = settings.locale');
    expect(app).toContain('locale={settings.locale}');
  });
  it('ArrangeDial: labelled segments from DIAL_LAYOUT, aria-disabled for dancer; stickers do not block touch', () => {
    const dial = read('./ArrangeDial.svelte');
    expect(dial).toContain('DIAL_LAYOUT');
    expect(dial).toMatch(/aria-label=\{tr\(/);
    expect(dial).toContain('aria-disabled');
    expect(read('./Stage3D.svelte')).toMatch(/\.stickers[\s\S]*pointer-events:\s*none/);
  });
  it('About shows the draft note and new TBC items', () => {
    const a = read('./About.svelte');
    expect(a).toContain("tr('about.lgDraft')");
    expect(read('../about.ts')).toContain('about.tbc.noteNames');
  });
});
