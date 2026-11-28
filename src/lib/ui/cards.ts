// Pure Instrument_Card list (Requirements 17.4, 17.6).
import { CARD_HUES, ICONS } from '../icons';
import type { PickerEntry, PickerId } from '../picker';
import { tEn, type Locale } from '../i18n';

/** Local name on top, English below, for any locale other than en (Requirement 13). Pure. */
export function nameDisplay(tr: (key: string) => string, labelKey: string, locale: Locale): { primary: string; secondary: string | null } {
  const primary = tr(labelKey);
  if (locale === 'en') return { primary, secondary: null };
  return { primary, secondary: tEn(labelKey) };
}

/** Smallest card edge in CSS px (Requirement 17.6). */
export const MIN_CARD_PX = 72;

export interface Card {
  id: PickerId;
  labelKey: string;
  subtitleKey: string;
  disabled: boolean;
  reason?: string;
  /** SVG path for the icon. */
  icon: string;
  /** Glow hue in degrees. */
  hue: number;
}

/** One card per picker entry, in order. Future_Instruments never appear here. */
export function buildCards(entries: readonly PickerEntry[]): Card[] {
  return entries.map((e) => ({
    id: e.id,
    labelKey: e.labelKey,
    subtitleKey: e.subtitleKey,
    disabled: e.disabled,
    ...(e.reason ? { reason: e.reason } : {}),
    icon: ICONS[e.id],
    hue: CARD_HUES[e.id],
  }));
}

/** Smallest chip edge in CSS px in the compact picker (Requirement 19.3). */
export const MIN_CHIP_PX = 44;

/** One note line for the compact picker: limit message, disabled reasons, drum note. Empty when none. */
export function noteText(cards: readonly Card[], limitMsg: string, drumNote: string): string {
  const parts = [limitMsg, ...cards.filter((c) => c.disabled && c.reason).map((c) => c.reason ?? '')];
  if (drumNote && cards.some((c) => c.id === 'drums')) parts.push(drumNote);
  return parts.filter(Boolean).join(' ');
}

/** Translate with a fallback when a key is missing (t returns empty or the key itself). */
export function labelOr(tr: (key: string) => string, key: string, fallback: string): string {
  const v = tr(key);
  return v && v !== key ? v : fallback;
}
