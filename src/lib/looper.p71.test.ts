import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { addLayer, toggleMute, deleteLayer, clearLayers, MAX_LAYERS, type Layer } from './looper';
describe('Feature: omuziki-studio, Property 71: Layers never exceed 8, and mute, delete, and clear behave as set operations', () => {
  /** **Validates: Requirements 25.11, 25.12** */
  it('holds', () => {
    fc.assert(
      fc.property(fc.array(fc.nat({ max: 20 }), { maxLength: 30 }), (ids) => {
        let layers: Layer[] = [];
        ids.forEach((id, i) => {
          const r = addLayer(layers, [], i);
          expect(r.added).toBe(layers.length < MAX_LAYERS);
          layers = r.layers;
          expect(layers.length).toBeLessThanOrEqual(MAX_LAYERS);
        });
        for (const l of layers) {
          const m = toggleMute(layers, l.id);
          expect(m.find((x) => x.id === l.id)?.muted).toBe(!l.muted);
          expect(m.length).toBe(layers.length);
          expect(toggleMute(m, l.id)).toEqual(layers);
          expect(deleteLayer(layers, l.id).some((x) => x.id === l.id)).toBe(false);
          expect(deleteLayer(layers, l.id).length).toBe(layers.length - 1);
        }
        expect(clearLayers()).toEqual([]);
      }),
      { numRuns: 100 },
    );
  });
});
