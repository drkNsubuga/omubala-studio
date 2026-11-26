import fc from 'fast-check';
import type { NoteEvent } from './take';
export const noteEvent = fc.record({
  t: fc.integer({ min: -50, max: 3000 }),
  targetId: fc.constantFrom('a', 'b', 'c'),
  type: fc.constantFrom('down', 'up') as fc.Arbitrary<'down' | 'up'>,
}) as fc.Arbitrary<NoteEvent>;
export const noteEvents = fc.array(noteEvent, { maxLength: 40 });
