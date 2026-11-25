import aboutJson from '../../data/about.json';
import {
  FUTURE_INSTRUMENTS,
  tbcInstrumentIds,
  type TuningEntry,
} from './instruments';

export interface AboutData {
  /** Confirmed consultant name, or null until one is confirmed. */
  consultant: string | null;
  tbcData: string[];
}

export interface AboutModel {
  /** Name only when a non-empty confirmed consultant is set. */
  consultant: string | null;
  tbcData: string[];
  /** Instruments showing the "tuning under review" badge. */
  tbcInstrumentIds: string[];
  /** Text-only list; no Stage exists for these. */
  futureInstruments: string[];
}

/** Shipped About data (data/about.json). */
export const about: AboutData = aboutJson as AboutData;

export function aboutModel(
  data: AboutData,
  tuning: TuningEntry[],
): AboutModel {
  const name =
    typeof data.consultant === 'string' ? data.consultant.trim() : '';
  return {
    consultant: name === '' ? null : name,
    tbcData: [...(data.tbcData ?? [])],
    tbcInstrumentIds: tbcInstrumentIds(tuning),
    futureInstruments: [...FUTURE_INSTRUMENTS],
  };
}
