import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const bar = read('./RecordBar.svelte');
const loop = read('./LoopPanel.svelte');
const take = read('./TakePanel.svelte');
const i18n = JSON.parse(read('../../../data/i18n.json')) as { en: Record<string, string> };

describe('transport UI', () => {
  it('the four transport buttons are labelled and at least 44 px', () => {
    for (const k of ['transport.record', 'transport.play', 'transport.pause', 'transport.stop', 'transport.more']) {
      expect(bar).toContain(k);
      expect(i18n.en[k]).toBeTruthy();
    }
    expect(bar).toMatch(/min-width: 44px;\s*min-height: 44px/);
  });
  it('Play flips to Pause with aria-pressed; Record has aria-pressed and ignores Play while recording', () => {
    expect(bar).toContain('aria-pressed={playing}');
    expect(bar).toContain("playing ? tr('transport.pause') : tr('transport.play')");
    expect(bar).toContain('aria-pressed={recording}');
    expect(bar).toContain('disabled={recording');
  });
  it('More has aria-expanded and Escape closes the overlay', () => {
    expect(bar).toContain('aria-expanded={open}');
    expect(bar).toContain('aria-controls="transport-more"');
    expect(bar).toMatch(/e\.key === 'Escape'/);
    expect(bar).toContain('role="tablist"');
    expect(bar).toMatch(/max-height: 60dvh/);
  });
  it('no progress bar with reduced motion, and the position is a timer', () => {
    expect(bar).toContain('{#if !reducedMotion');
    expect(bar).toContain('role="timer"');
  });
  it('Mute buttons have aria-pressed and a name with the Layer number; tempo and bars lock', () => {
    expect(loop).toContain('aria-pressed={l.muted}');
    expect(loop).toMatch(/aria-label="\{tr\(l\.muted[^"]*\{i \+ 1\}"/);
    expect(loop.match(/disabled=\{lp\.locked\}/g)?.length).toBeGreaterThanOrEqual(3);
    expect(loop).toContain('role="status"');
  });
  it('the Take Share button is disabled for a Take with no Blob', () => {
    expect(take).toContain('hasBlob');
    expect(take).toContain('disabled={noBlob}');
  });
  it('the bar no longer owns a Recorder or audio element', () => {
    expect(bar).not.toContain('createRecorder');
    expect(bar).not.toContain('<audio');
  });
  it('every i18n key used by the panels exists', () => {
    const used = [...(bar + loop + take).matchAll(/tr\(\s*(?:l\.muted \? )?'([a-z.0-9A-Z]+)'/g)].map((m) => m[1]);
    for (const k of used) expect(i18n.en[k], k).toBeTruthy();
  });
});

describe('Download in the main row', () => {
  it('shows a Download button in the main row once a take has audio, and not while recording or exporting', () => {
    const row = bar.slice(bar.indexOf('<div class="row">'), bar.indexOf('role="timer"'));
    expect(row).toContain('{#if canDownload}');
    expect(row).toContain('session.downloadTake()');
    expect(row).toContain("tr('ui.download')");
    expect(bar).toMatch(/canDownload = \$derived\(!!take\?\.hasBlob && !recording && !snap\.loop\.exporting\)/);
    expect(i18n.en['ui.download']).toBeTruthy();
  });
});

describe('narrow screens show icons, with the words kept for assistive tools', () => {
  it('every transport button has an icon and a label span that is hidden visually in the compact layout', () => {
    const row = bar.slice(bar.indexOf('<div class="row">'), bar.indexOf('role="timer"'));
    expect((row.match(/<svg/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect((row.match(/class="lbl"/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(bar).toMatch(/\.compact \.lbl[\s\S]*clip-path: inset\(50%\)/);
    expect(bar).toMatch(/\.compact \.status[\s\S]*position: absolute/);
  });
});
