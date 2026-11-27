import { describe, it, expect } from 'vitest';
import { nextViewMode } from './view-mode';

describe('nextViewMode', () => {
  it('falls back when Stage creation fails or the context is not restored', () => {
    expect(nextViewMode('stage3d', 'create-failed')).toBe('fallback');
    expect(nextViewMode('stage3d', 'context-lost')).toBe('fallback');
  });
  it('keeps the Stage after a restore', () => {
    expect(nextViewMode('stage3d', 'context-restored')).toBe('stage3d');
  });
  it('never returns to the Stage once in fallback', () => {
    for (const e of ['create-failed', 'context-lost', 'context-restored'] as const) {
      expect(nextViewMode('fallback', e)).toBe('fallback');
    }
  });
});

import { isPhoneLike } from './view-mode';
describe('slow-device fallback and phone detection', () => {
  it('too-slow moves the Stage to the 2D view for good', () => {
    expect(nextViewMode('stage3d', 'too-slow')).toBe('fallback');
    expect(nextViewMode('fallback', 'too-slow')).toBe('fallback');
  });
  it('a phone is a touch device with a short side under 700 px', () => {
    expect(isPhoneLike({ coarsePointer: true, shortSidePx: 412 })).toBe(true);
    expect(isPhoneLike({ coarsePointer: true, shortSidePx: 820 })).toBe(false); // tablet
    expect(isPhoneLike({ coarsePointer: false, shortSidePx: 412 })).toBe(false); // small laptop window
    expect(isPhoneLike({ coarsePointer: true, shortSidePx: Number.NaN })).toBe(false);
  });
});
