import { describe, it, expect } from 'vitest';
import { addTake, beginDraft, recordEvent, isDraftFull, finishDraft, neededPickers, pairNotes, MAX_TAKES, MAX_TAKE_EVENTS, MAX_TAKE_MS } from './take';
describe('take', () => {
  it('addTake keeps the newest five', () => {
    let t: ReturnType<typeof addTake> = [];
    for (let i = 1; i <= 7; i++) t = addTake(t, { id: i, durationMs: 1, events: [] });
    expect(t.map((x) => x.id)).toEqual([3, 4, 5, 6, 7]);
    expect(t.length).toBe(MAX_TAKES);
  });
  it('draft caps events and time', () => {
    let d = beginDraft(0);
    for (let i = 0; i < MAX_TAKE_EVENTS + 10; i++) d = recordEvent(d, i, 'a', i % 2 ? 'up' : 'down');
    expect(d.events.length).toBeLessThanOrEqual(MAX_TAKE_EVENTS);
    expect(isDraftFull(beginDraft(0), MAX_TAKE_MS)).toBe(true);
  });
  it('a repeated down closes the open note first', () => {
    let d = beginDraft(0);
    d = recordEvent(d, 10, 'a', 'down');
    d = recordEvent(d, 20, 'a', 'down');
    expect(d.events.map((e) => e.type)).toEqual(['down', 'up', 'down']);
    expect(finishDraft(d, 30, 1).events.at(-1)?.type).toBe('up');
  });
  it('neededPickers is first-use order, no duplicates, skips unknown', () => {
    const ev = ['x1', 'y1', 'x2', 'zz'].map((targetId) => ({ t: 0, targetId, type: 'down' as const }));
    const m: Record<string, 'drums' | 'flute'> = { x1: 'drums', x2: 'drums', y1: 'flute' };
    expect(neededPickers(ev, (id) => m[id])).toEqual(['drums', 'flute']);
  });
  it('pairNotes gives null for open note', () => {
    expect(pairNotes([{ t: 1, targetId: 'a', type: 'down' }])).toEqual([{ targetId: 'a', downT: 1, upT: null }]);
  });
});
