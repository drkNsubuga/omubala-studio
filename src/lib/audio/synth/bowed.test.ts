import { describe, it, expect } from 'vitest';
import { glideTimeSec } from './bowed';
describe('endingidi glide', () => {
  it('is bounded and grows with the leap', () => {
    for (const [a, b] of [[220, 247], [220, 440], [220, 220.5], [0, 220], [NaN, 220], [220, -1]]) {
      const g = glideTimeSec(a, b);
      expect(g === 0 || (g >= 0.04 && g <= 0.16)).toBe(true);
    }
    expect(glideTimeSec(220, 440)).toBeGreaterThan(glideTimeSec(220, 233));
    expect(glideTimeSec(0, 220)).toBe(0);
  });
});
