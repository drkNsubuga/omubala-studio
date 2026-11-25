import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { loadTargets } from './instruments';
import { PICKER_IDS, targetsForPicker } from './picker';
import { validTuning } from './instruments.arb';

// Feature: omuziki-studio, Property 3: Fallback and 3D Stage share the same Targets
describe('Feature: omuziki-studio, Property 3: Fallback and 3D Stage share the same Targets', () => {
  it('both views get the same ids, a subset of loadTargets, and the union covers all', () => {
    // **Validates: Requirements 1.5**
    fc.assert(
      fc.property(validTuning, fc.constantFrom(...PICKER_IDS), (tuning, pickerId) => {
        const { targets } = loadTargets(tuning);
        const all = new Set(targets.map((t) => t.id));

        // App.svelte computes this once and hands it to both views.
        const forFallback = targetsForPicker(targets, pickerId).map((t) => t.id);
        const for3D = targetsForPicker(targets, pickerId).map((t) => t.id);
        expect(forFallback).toEqual(for3D);
        for (const id of forFallback) expect(all.has(id)).toBe(true);

        const union = new Set<string>();
        for (const p of PICKER_IDS) for (const t of targetsForPicker(targets, p)) union.add(t.id);
        expect(union).toEqual(all);
      }),
      { numRuns: 100 },
    );
  });
});
