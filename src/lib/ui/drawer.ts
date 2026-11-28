// Pure Settings_Drawer state machine and setting edits (Requirements 17.7, 15.2 to 15.4).
import type { DancerMode, DancerWho, MotionPref, Settings } from '../settings';

export type DrawerEvent = 'button' | 'escape' | 'outside' | 'inside';

export interface DrawerState {
  open: boolean;
  /** Where focus belongs after the last transition. */
  focus: 'button' | 'panel';
}

export const DRAWER_CLOSED: Readonly<DrawerState> = Object.freeze({ open: false, focus: 'button' });

/**
 * - button: toggles (a second tap closes).
 * - escape / outside: close when open, no change when closed.
 * - inside: a tap inside the panel changes nothing.
 * Opening moves focus into the panel; closing returns it to the button.
 */
export function reduceDrawer(state: DrawerState, ev: DrawerEvent): DrawerState {
  switch (ev) {
    case 'button':
      return state.open ? { open: false, focus: 'button' } : { open: true, focus: 'panel' };
    case 'escape':
    case 'outside':
      return state.open ? { open: false, focus: 'button' } : state;
    case 'inside':
      return state;
  }
}

export interface Option<T extends string> {
  value: T;
  key: string;
  fallback: string;
}

export const DANCER_MODE_OPTIONS: readonly Option<DancerMode>[] = [
  { value: 'off', key: 'settings.dancers.off', fallback: 'Off' },
  { value: 'lead', key: 'settings.dancers.lead', fallback: 'Lead pair' },
  { value: 'group', key: 'settings.dancers.group', fallback: 'Full group' },
];
export const DANCER_WHO_OPTIONS: readonly Option<DancerWho>[] = [
  { value: 'both', key: 'settings.who.both', fallback: 'Both' },
  { value: 'male', key: 'settings.who.male', fallback: 'Male' },
  { value: 'female', key: 'settings.who.female', fallback: 'Female' },
];
export const MOTION_OPTIONS: readonly Option<MotionPref>[] = [
  { value: 'system', key: 'settings.motion.system', fallback: 'System default' },
  { value: 'reduce', key: 'settings.motion.reduce', fallback: 'Reduce' },
];
export const LOCALE_OPTIONS: readonly Option<Settings['locale']>[] = [
  { value: 'en', key: '', fallback: 'EN' },
  { value: 'lg', key: '', fallback: 'LG' },
];

/** Each edit returns a new Settings; the input is never mutated. */
export const edit = {
  dancerMode: (s: Settings, mode: DancerMode): Settings => ({ ...s, dancers: { ...s.dancers, mode } }),
  dancerWho: (s: Settings, who: DancerWho): Settings => ({ ...s, dancers: { ...s.dancers, who } }),
  singers: (s: Settings, singers: boolean): Settings => ({ ...s, singers }),
  motion: (s: Settings, motion: MotionPref): Settings => ({ ...s, motion }),
  locale: (s: Settings, locale: Settings['locale']): Settings => ({ ...s, locale }),
  notation: (s: Settings, notation: Settings['notation']): Settings => ({ ...s, notation }),
  batterySaver: (s: Settings, batterySaver: boolean): Settings => ({ ...s, batterySaver }),
};
