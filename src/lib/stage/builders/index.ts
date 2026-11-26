import type { Group } from 'three';
import type { Target } from '../../instruments';
import { buildAdungu } from './adungu';
import { buildAkogo } from './akogo';
import { buildDrums } from './drum';
import { buildEndingidi } from './endingidi';
import { buildEnkwanzi } from './enkwanzi';
import { buildEnsaasi } from './ensaasi';
import { buildFlute } from './flute';
import { buildXylophone } from './xylophone';

export { buildAdungu, buildAkogo, buildDrums, buildEndingidi, buildEnkwanzi, buildEnsaasi, buildFlute, buildXylophone };

/**
 * Builds the Group for one picker entry. `pickerId` is `drums`, `xylophone`, `flute`,
 * `adungu`, `akogo` or `enkwanzi`; any `drum-*` instrumentId is also accepted.
 * Unknown ids return `null`.
 */
export function buildInstrument(pickerId: string, targets: readonly Target[]): Group | null {
  if (pickerId === 'drums' || pickerId.startsWith('drum-')) return buildDrums(targets);
  switch (pickerId) {
    case 'xylophone':
      return buildXylophone(targets);
    case 'flute':
      return buildFlute(targets);
    case 'adungu':
      return buildAdungu(targets);
    case 'akogo':
      return buildAkogo(targets);
    case 'enkwanzi':
      return buildEnkwanzi(targets);
    case 'endingidi':
      return buildEndingidi(targets);
    case 'ensaasi':
      return buildEnsaasi(targets);
    default:
      return null;
  }
}
