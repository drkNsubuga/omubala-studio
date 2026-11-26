// Shared fast-check generators for instruments property tests.
import fc from 'fast-check';
import type { TuningEntry } from './instruments';

const status = fc.constantFrom<'TBC' | 'confirmed'>('TBC', 'confirmed');
const keys = (min: number, max: number) =>
  fc.array(
    fc.record({
      freqHz: fc.double({ min: 50, max: 4000, noNaN: true }),
      name: fc.string({ maxLength: 8 }),
    }),
    { minLength: min, maxLength: max },
  );

export const xylophoneEntry = (min = 8, max = 49) =>
  fc.record({
    instrumentId: fc.constant('xylophone'),
    name: fc.string({ maxLength: 8 }),
    status,
    keys: keys(min, max),
  }) as fc.Arbitrary<TuningEntry>;

const pitchedEntry = (id: string) =>
  fc.record({
    instrumentId: fc.constant(id),
    name: fc.string({ maxLength: 8 }),
    status,
    keys: keys(1, 12),
  }) as fc.Arbitrary<TuningEntry>;

const drumEntry = (id: string) =>
  fc.record({
    instrumentId: fc.constant(id),
    name: fc.string({ maxLength: 8 }),
    status,
  }) as fc.Arbitrary<TuningEntry>;

/** Entries for the other five Core_Instruments (all valid). */
export const otherEntries: fc.Arbitrary<TuningEntry[]> = fc
  .tuple(
    drumEntry('drum-low'),
    drumEntry('drum-mid'),
    drumEntry('drum-high'),
    drumEntry('drum-engalabi'),
    pitchedEntry('flute'),
    pitchedEntry('adungu'),
    pitchedEntry('akogo'),
    pitchedEntry('enkwanzi'),
  )
  .map((t) => t as TuningEntry[]);

/** Valid TuningEntry[] covering all six Core_Instruments. */
export const validTuning: fc.Arbitrary<TuningEntry[]> = fc
  .tuple(xylophoneEntry(), otherEntries)
  .map(([x, rest]) => [...rest, x]);
