// Pure instrument picker logic (Requirements 1.5, 2.7, 2.14, 8.5).
import type { Target, TuningError } from './instruments';

export type PickerId = 'drums' | 'xylophone' | 'flute' | 'adungu' | 'akogo' | 'enkwanzi' | 'ensaasi' | 'endingidi';

export interface PickerEntry {
  id: PickerId;
  /** i18n keys in data/i18n.json. */
  labelKey: string;
  subtitleKey: string;
  disabled: boolean;
  /** Error reason shown when disabled. */
  reason?: string;
}

/** The Core_Instruments (six, plus the ensaasi shaker); no Future_Instruments. Drums group drum-low/mid/high. */
export const PICKER_IDS: readonly PickerId[] = [
  'drums',
  'xylophone',
  'flute',
  'adungu',
  'akogo',
  'enkwanzi',
  'ensaasi',
  'endingidi',
];

const LABEL_KEY: Record<PickerId, string> = {
  drums: 'instrument.engoma',
  xylophone: 'instrument.xylophone',
  flute: 'instrument.flute',
  adungu: 'instrument.adungu',
  akogo: 'instrument.akogo',
  enkwanzi: 'instrument.enkwanzi',
  ensaasi: 'instrument.ensaasi',
  endingidi: 'instrument.endingidi',
};

/** Tuning instrumentIds belonging to a picker entry. */
function belongs(pickerId: PickerId, instrumentId: string): boolean {
  return pickerId === 'drums' ? instrumentId.startsWith('drum-') : instrumentId === pickerId;
}

/** Targets for the selected instrument, taken from the one shared Target list. */
export function targetsForPicker(targets: readonly Target[], pickerId: PickerId): Target[] {
  return targets.filter((t) => belongs(pickerId, t.instrumentId));
}

/** An entry is disabled when loadTargets reported an error for it or it has no Targets. */
export function pickerEntries(
  targets: readonly Target[],
  errors: readonly TuningError[],
): PickerEntry[] {
  return PICKER_IDS.map((id) => {
    const err = errors.find((e) => belongs(id, e.instrumentId));
    const disabled = err !== undefined || targetsForPicker(targets, id).length === 0;
    return {
      id,
      labelKey: LABEL_KEY[id],
      subtitleKey: `${LABEL_KEY[id]}.subtitle`,
      disabled,
      ...(err ? { reason: err.reason } : {}),
    };
  });
}

/** Maximum instruments in the Active_Set (Requirement 12.1). */
export const MAX_ACTIVE = 3;

export interface ToggleResult {
  set: PickerId[];
  messageKey?: 'picker.limit';
}

/** Toggle an instrument in the Active_Set; size stays within 1..MAX_ACTIVE. */
export function toggleActive(set: readonly PickerId[], id: PickerId): ToggleResult {
  if (set.includes(id)) {
    if (set.length <= 1) return { set: [...set] };
    return { set: set.filter((x) => x !== id) };
  }
  if (set.length >= MAX_ACTIVE) return { set: [...set], messageKey: 'picker.limit' };
  return { set: [...set, id] };
}

/** First enabled entry, used as the default and as a fallback if the selection is disabled. */
export function firstEnabled(entries: readonly PickerEntry[]): PickerId {
  return (entries.find((e) => !e.disabled) ?? entries[0]).id;
}
