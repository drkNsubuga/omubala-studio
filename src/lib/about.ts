import aboutJson from '../../data/about.json';
import {
  FUTURE_INSTRUMENTS,
  tbcInstrumentIds,
  type TuningEntry,
} from './instruments';

export interface AboutLink {
  name: string;
  url: string;
}

export interface AboutCredit {
  name: string;
  url: string;
  packs: AboutLink[];
  /** Licence name; must appear in the licence file. */
  licence: string;
  /** Licence file path relative to the app base. */
  licenceFile: string;
}

export interface AboutData {
  /** Confirmed consultant name, or null until one is confirmed. */
  consultant: string | null;
  credits?: AboutCredit[];
  tbcData: string[];
}

/** i18n keys (data/i18n.json) for the TBC data list, in display order. */
// TODO(cultural-review): every item below is TBC until reviewed.
export const TBC_KEYS: readonly string[] = [
  'about.tbc.names',
  'about.tbc.tunings',
  'about.tbc.lessons',
  'about.tbc.luganda',
  'about.tbc.drums',
  'about.tbc.singers',
  'about.tbc.garments',
  'about.tbc.noteNames',
  'about.tbc.zoneGlyphs',
];

export interface AboutModel {
  /** i18n keys of the TBC data items; the view renders them with tr(). */
  tbcKeys: string[];
  /** Name only when a non-empty confirmed consultant is set. */
  consultant: string | null;
  credits: AboutCredit[];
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
    credits: (data.credits ?? []).map((c) => ({
      ...c,
      packs: c.packs.map((p) => ({ ...p })),
    })),
    tbcData: [...(data.tbcData ?? [])],
    tbcKeys: [...TBC_KEYS],
    tbcInstrumentIds: tbcInstrumentIds(tuning),
    futureInstruments: [...FUTURE_INSTRUMENTS],
  };
}
