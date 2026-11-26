import { describe, it, expect } from 'vitest';
import { IDLE, transport, spaceToggles, formatTakePosition, type SpaceInfo } from './transport';
const base: SpaceInfo = { code: 'Space', repeat: false, ctrl: false, alt: false, meta: false, shift: false, targetTag: 'body', targetRole: null, editable: false };
const play = { mode: 'play' as const, arranging: false, recording: false };
describe('transport', () => {
  it('spaceToggles rules', () => {
    expect(spaceToggles(base, play)).toBe(true);
    for (const o of [{ targetTag: 'button' }, { targetTag: 'input' }, { targetRole: 'tab' }, { editable: true }, { ctrl: true }, { alt: true }, { meta: true }, { repeat: true }]) {
      expect(spaceToggles({ ...base, ...o }, play)).toBe(false);
    }
    for (const c of [{ ...play, mode: 'learn' as const }, { ...play, mode: 'about' as const }, { ...play, arranging: true }, { ...play, recording: true }]) {
      expect(spaceToggles(base, c)).toBe(false);
    }
  });
  it('formats position', () => {
    expect(formatTakePosition(7000, 12000)).toBe('0:07 / 0:12');
    expect(formatTakePosition(99000, 12000)).toBe('0:12 / 0:12');
  });
  it('record from negative, ended and stop go idle', () => {
    const r = transport(IDLE, { type: 'record', fromMs: -2400 }, 5);
    expect(r.posMs).toBe(-2400);
    const p = transport(IDLE, { type: 'play' }, 0);
    expect(transport(p, { type: 'ended' }, 9)).toEqual({ mode: 'idle', posMs: 0, sinceMs: 9 });
    expect(transport(p, { type: 'stop' }, 9).mode).toBe('idle');
  });
});
