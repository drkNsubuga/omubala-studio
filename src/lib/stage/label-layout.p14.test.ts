import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { layoutLabels, MIN_STICKER_PX, MAX_STICKER_PX, MIN_TARGET_PX, type TargetRect } from './label-layout';
import { noteRangeLabel } from './notation';
const rectArb = fc.record({
  x: fc.double({ min: 0, max: 400, noNaN: true }),
  y: fc.double({ min: 0, max: 400, noNaN: true }),
  w: fc.double({ min: 1, max: 80, noNaN: true }),
  h: fc.double({ min: 1, max: 80, noNaN: true }),
});
const tArb = fc.uniqueArray(
  fc.record({ id: fc.integer({ min: 0, max: 999 }), rect: rectArb, f: fc.option(fc.double({ min: 50, max: 2000, noNaN: true }), { nil: undefined }), key: fc.option(fc.constantFrom('A', 'S', 'D'), { nil: undefined }) }),
  { selector: (r) => r.id, maxLength: 25 },
).map((rs) => rs.map((r): TargetRect => ({ targetId: 't' + r.id, rect: r.rect, freqHz: r.f ?? 220, key: r.key })));
const noKb = { likelyKeyboard: false, keyLabelOf: () => undefined };
const ov = (a: TargetRect['rect'], b: TargetRect['rect']) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;describe('Feature: arrange-dial-notation-i18n, Property 14: Merged sticker text is the note range of its members', () => {
  /** **Validates: Requirements 9.3** */
  it('holds', () => {
    fc.assert(fc.property(tArb, (ts) => {
      const by = new Map(ts.map((t) => [t.targetId, t]));
      for (const p of layoutLabels(ts, noKb)) {
        if (p.targetIds.length < 2) continue;
        const fs = p.targetIds.map((id) => by.get(id)!.freqHz as number);
        expect(p.text).toBe(noteRangeLabel(Math.min(...fs), Math.max(...fs)));
      }
    }), { numRuns: 100 });
  });
});

