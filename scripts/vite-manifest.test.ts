import { describe, it, expect } from 'vitest';
import { manifest } from '../vite.config';

// Validates: Requirement 6.2
describe('PWA manifest', () => {
  it('has a name', () => {
    expect(manifest.name).toBeTruthy();
  });

  it('displays standalone', () => {
    expect(manifest.display).toBe('standalone');
  });

  it('has 192 and 512 icons', () => {
    const sizes = manifest.icons.map((i) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    for (const icon of manifest.icons) expect(icon.src).toBeTruthy();
  });
});
