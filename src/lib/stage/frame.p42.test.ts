import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { fitCameraToBox } from './frame';
import { boxArb } from './frame.p41.test';

// Feature: omuziki-studio, Property 42: Camera frame recomputation is a pure function of its inputs
describe('Property 42', () => {
  it('returns equal results for equal inputs and does not depend on earlier calls', () => {
    // **Validates: Requirements 17.2**
    fc.assert(
      fc.property(boxArb, boxArb, fc.double({ min: 0.3, max: 3, noNaN: true }), (b1, b2, aspect) => {
        const first = fitCameraToBox(b1, aspect);
        fitCameraToBox(b2, aspect);
        expect(fitCameraToBox(b1, aspect)).toEqual(first);
      }),
      { numRuns: 100 },
    );
  });

  it('treats non-positive or non-finite aspect as 1 without throwing', () => {
    fc.assert(
      fc.property(
        boxArb,
        fc.constantFrom(0, -1, -2.5, NaN, Infinity, -Infinity),
        (box, bad) => {
          expect(fitCameraToBox(box, bad)).toEqual(fitCameraToBox(box, 1));
        },
      ),
      { numRuns: 100 },
    );
  });
});
