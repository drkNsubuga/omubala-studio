import { describe, it, expect } from 'vitest';
import { BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute } from 'three';
import { removeLegTriangles } from './dancers';

function geo() {
  // Four vertices on bone 0 (pelvis), four on bone 1 (thigh_l), one triangle each plus one mixed.
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(new Array(8 * 3).fill(0), 3));
  g.setAttribute('skinIndex', new Uint16BufferAttribute([0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], 4));
  g.setAttribute('skinWeight', new Float32BufferAttribute([1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,0,0], 4));
  g.setIndex([0, 1, 2, 4, 5, 6, 2, 3, 4]); // body, leg, mixed
  return g;
}
describe('removeLegTriangles', () => {
  it('removes only triangles whose corners are all leg-weighted', () => {
    const g = geo();
    expect(removeLegTriangles(g, ['pelvis', 'thigh_l'])).toBe(1);
    expect(Array.from(g.getIndex()!.array)).toEqual([0, 1, 2, 2, 3, 4]);
  });
  it('does nothing when no bone is a leg, or the attributes are missing', () => {
    const g = geo();
    expect(removeLegTriangles(g, ['pelvis', 'spine_01'])).toBe(0);
    expect(g.getIndex()!.count).toBe(9);
    expect(removeLegTriangles(new BufferGeometry(), ['thigh_l'])).toBe(0);
  });
  it('never removes every triangle', () => {
    const g = new BufferGeometry();
    g.setAttribute('skinIndex', new Uint16BufferAttribute([0,0,0,0, 0,0,0,0, 0,0,0,0], 4));
    g.setAttribute('skinWeight', new Float32BufferAttribute([1,0,0,0, 1,0,0,0, 1,0,0,0], 4));
    g.setIndex([0, 1, 2]);
    expect(removeLegTriangles(g, ['calf_l'])).toBe(0);
  });
});
