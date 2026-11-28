import { describe, it, expect } from 'vitest';
import { layoutLabels } from './label-layout';
const noKb = { likelyKeyboard: false, keyLabelOf: () => undefined };
describe('layoutLabels', () => {
  it('all targets at one position give one sticker', () => {
    const ts = [1, 2, 3].map((i) => ({ targetId: 't' + i, freqHz: 220 * i, rect: { x: 10, y: 10, w: 40, h: 40 } }));
    expect(layoutLabels(ts, noKb)).toHaveLength(1);
  });
  it('merges small neighbours into a range label', () => {
    const ts = [
      { targetId: 'a', freqHz: 261.63, rect: { x: 0, y: 0, w: 10, h: 10 } },
      { targetId: 'b', freqHz: 329.63, rect: { x: 12, y: 0, w: 10, h: 10 } },
    ];
    expect(layoutLabels(ts, noKb)[0].text).toBe('C4–E4');
  });
  it('a degenerate rect never yields a visible sticker', () => {
    expect(layoutLabels([{ targetId: 'z', freqHz: 440, rect: { x: NaN, y: 0, w: 0, h: 0 } }], noKb)).toEqual([]);
  });
});
