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
