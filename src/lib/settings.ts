// Settings model: one versioned localStorage record (Requirements 15.2 to 15.5, 17.7).
// Holds no personal data (Requirement 8.3).
import type { Locale } from './i18n';
import { DEFAULT_LAYOUT, parseLayout, type Layout } from './stage/arrange';
import { NOTATION_MODES, type NotationMode } from './stage/notation';

export type DancerMode = 'off' | 'lead' | 'group';
export type DancerWho = 'both' | 'male' | 'female';
export type MotionPref = 'system' | 'reduce';

export interface Settings {
  dancers: { mode: DancerMode; who: DancerWho };
  singers: boolean;
  motion: MotionPref;
  locale: Locale;
  batterySaver: boolean;
  /** How notes are shown on the instruments: off, letters (C4), solfège (Do) or both. */
  notation: NotationMode;
  /** Arrange mode placements and camera view (Requirement 22). */
  layout: Layout;
}

export const SETTINGS_KEY = 'omuziki.settings.v1';

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  dancers: Object.freeze({ mode: 'lead', who: 'both' }) as Settings['dancers'],
  // Background singers start off everywhere; one tap in Settings turns them on.
  singers: false,
  motion: 'system',
  locale: 'en',
  batterySaver: false,
  notation: 'letters',
  layout: DEFAULT_LAYOUT,
});

const MODES: readonly DancerMode[] = ['off', 'lead', 'group'];
const WHOS: readonly DancerWho[] = ['both', 'male', 'female'];
const MOTIONS: readonly MotionPref[] = ['system', 'reduce'];
const LOCALES: readonly Locale[] = ['en', 'lg'];

function pick<T>(allowed: readonly T[], v: unknown, fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

/** Defaults for a phone: the same, but with the dancers off (they are the costliest part of the Stage). */
export const PHONE_DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  ...DEFAULT_SETTINGS,
  dancers: Object.freeze({ mode: 'off', who: 'both' }) as Settings['dancers'],
});
/** Defaults for this device. Saved choices always win over these. */
export function defaultSettingsFor(phone: boolean): Readonly<Settings> {
  return phone ? PHONE_DEFAULT_SETTINGS : DEFAULT_SETTINGS;
}

/** Never throws. Invalid or missing fields take defaults; valid fields are kept. */
export function parseSettings(raw: string | null | undefined, d: Readonly<Settings> = DEFAULT_SETTINGS): Settings {
  let obj: Record<string, unknown> = {};
  try {
    if (typeof raw === 'string') {
      const j: unknown = JSON.parse(raw);
      if (j && typeof j === 'object' && !Array.isArray(j)) obj = j as Record<string, unknown>;
    }
  } catch {
    obj = {};
  }
  const dn = obj.dancers && typeof obj.dancers === 'object' && !Array.isArray(obj.dancers)
    ? (obj.dancers as Record<string, unknown>)
    : {};
  return {
    dancers: {
      mode: pick(MODES, dn.mode, d.dancers.mode),
      who: pick(WHOS, dn.who, d.dancers.who),
    },
    singers: typeof obj.singers === 'boolean' ? obj.singers : d.singers,
    motion: pick(MOTIONS, obj.motion, d.motion),
    locale: pick(LOCALES, obj.locale, d.locale),
    batterySaver: typeof obj.batterySaver === 'boolean' ? obj.batterySaver : d.batterySaver,
    // Older saves stored a boolean.
    notation: obj.notation === true ? 'letters' : obj.notation === false ? 'off' : pick(NOTATION_MODES, obj.notation, d.notation),
    layout: parseLayout(obj.layout),
  };
}

export function serialiseSettings(s: Settings): string {
  return JSON.stringify(s);
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function loadSettings(storage?: Pick<Storage, 'getItem'>, defaults: Readonly<Settings> = DEFAULT_SETTINGS): Settings {
  try {
    const st = storage ?? defaultStorage();
    return parseSettings(st ? st.getItem(SETTINGS_KEY) : null, defaults);
  } catch {
    return parseSettings(null, defaults);
  }
}

export function saveSettings(s: Settings, storage?: Pick<Storage, 'setItem'>): void {
  try {
    const st = storage ?? defaultStorage();
    st?.setItem(SETTINGS_KEY, serialiseSettings(s));
  } catch {
    // Storage can throw in private browsing; run without persistence.
  }
}

/** The motion setting can only add reduction, never remove the OS preference. */
export function effectiveReducedMotion(s: Settings, systemReduced: boolean): boolean {
  return systemReduced || s.motion === 'reduce';
}
