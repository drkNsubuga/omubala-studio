import { describe, it, expect } from 'vitest';
import { createKeyRouter } from './key-router';

function setup(map: Record<string, string>) {
  const log: string[] = [];
  let m = map;
  const r = createKeyRouter({
    resolve: (c) => m[c],
    down: (id) => log.push(`down:${id}`),
    up: (id) => log.push(`up:${id}`),
  });
  return { r, log, setMap: (n: Record<string, string>) => (m = n) };
}

describe('createKeyRouter', () => {
  it('plays on key-down and releases the same Target on key-up', () => {
    const { r, log } = setup({ KeyA: 't1' });
    r.keyDown({ code: 'KeyA' });
    r.keyUp({ code: 'KeyA' });
    expect(log).toEqual(['down:t1', 'up:t1']);
  });

  it('ignores repeat, ctrl/meta and unmapped codes', () => {
    const { r, log } = setup({ KeyA: 't1' });
    r.keyDown({ code: 'KeyA', repeat: true });
    r.keyDown({ code: 'KeyA', ctrlKey: true });
    r.keyDown({ code: 'KeyA', metaKey: true });
    r.keyDown({ code: 'KeyZ' });
    r.keyUp({ code: 'KeyZ' });
    expect(log).toEqual([]);
  });

  it('releases the original Target even if the keymap changed while held', () => {
    const { r, log, setMap } = setup({ KeyA: 't1' });
    r.keyDown({ code: 'KeyA' });
    setMap({ KeyA: 't2' });
    r.keyUp({ code: 'KeyA' });
    expect(log).toEqual(['down:t1', 'up:t1']);
  });

  it('releaseAll releases every held key once', () => {
    const { r, log } = setup({ KeyA: 't1', KeyS: 't2' });
    r.keyDown({ code: 'KeyA' });
    r.keyDown({ code: 'KeyS' });
    r.releaseAll();
    r.keyUp({ code: 'KeyA' });
    expect(log).toEqual(['down:t1', 'down:t2', 'up:t1', 'up:t2']);
  });
});
