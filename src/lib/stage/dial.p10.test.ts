import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { DIAL_SIZE, placeDial, type Rect } from './dial';

const overlap = (a: Rect, b: Rect): number => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

const bounds = fc.record({
  x: fc.integer({ min: -100, max: 100 }),
  y: fc.integer({ min: -100, max: 100 }),
  w: fc.integer({ min: DIAL_SIZE.w, max: 1200 }),
  h: fc.integer({ min: DIAL_SIZE.h, max: 1200 }),
});
const avoid = fc.record({
  x: fc.integer({ min: -200, max: 1300 }),
  y: fc.integer({ min: -200, max: 1300 }),
  w: fc.integer({ min: 1, max: 600 }),
  h: fc.integer({ min: 1, max: 600 }),
});

describe('Feature: arrange-dial-notation-i18n, Property 10: Dial placement avoids the selected item when possible, else minimizes overlap', () => {
  it('stays inside bounds, avoids if possible, else minimal overlap', () => {
    // **Validates: Requirements 5.1, 5.2, 5.3**
    fc.assert(
      fc.property(bounds, avoid, (b, a) => {
        const { w, h } = DIAL_SIZE;
        const r = placeDial(b, DIAL_SIZE, a);
        expect(r.w).toBe(w);
        expect(r.h).toBe(h);
        expect(r.x).toBeGreaterThanOrEqual(b.x);
        expect(r.y).toBeGreaterThanOrEqual(b.y);
        expect(r.x + w).toBeLessThanOrEqual(b.x + b.w);
        expect(r.y + h).toBeLessThanOrEqual(b.y + b.h);

        const maxX = b.x + b.w - w;
        const maxY = b.y + b.h - h;
        const cands: Rect[] = [
          { x: b.x, y: b.y, w, h },
          { x: maxX, y: b.y, w, h },
          { x: b.x, y: maxY, w, h },
          { x: maxX, y: maxY, w, h },
          { x: b.x + (b.w - w) / 2, y: maxY, w, h },
        ];
        const areas = cands.map((c) => overlap(c, a));
        const got = overlap(r, a);
        expect(cands.some((c) => c.x === r.x && c.y === r.y)).toBe(true);
        if (areas.some((x) => x === 0)) expect(got).toBe(0);
        else expect(got).toBeLessThanOrEqual(Math.min(...areas));
      }),
      { numRuns: 200 },
    );
  });
});
