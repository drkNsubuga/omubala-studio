// Automated_Shot definitions (Requirements 5.1, 5.6, 5.7, 5.9).
// Pure data and pure helpers only: no file system, browser or network access.
// Every on-screen label an action targets is a reference into data/i18n.json or a
// quoted label in docs/demo-script.md, so a UI label change surfaces as a missing target.

export interface Viewport {
  width: number;
  height: number;
}

/**
 * Where a target's label comes from.
 * - i18n: key in data/i18n.json (English value is the visible label)
 * - script: quoted label listed in docs/demo-script.md
 * - instrument: picker card, found by data-instrument; its i18n label key must exist
 * - css: structural selector with no visible label (never checked against labels)
 */
export type LabelRef =
  | { i18n: string }
  | { script: string }
  | { instrument: PickerKey }
  | { css: string };

export type PickerKey = 'drums' | 'xylophone' | 'flute' | 'adungu' | 'akogo' | 'enkwanzi' | 'ensaasi' | 'endingidi';

/** i18n label key of each picker card (mirrors LABEL_KEY in src/lib/picker.ts). */
export const PICKER_LABEL_KEYS: Readonly<Record<PickerKey, string>> = {
  drums: 'instrument.engoma',
  xylophone: 'instrument.xylophone',
  flute: 'instrument.flute',
  adungu: 'instrument.adungu',
  akogo: 'instrument.akogo',
  enkwanzi: 'instrument.enkwanzi',
  ensaasi: 'instrument.ensaasi',
  endingidi: 'instrument.endingidi',
};

export interface ShotTarget {
  label: LabelRef;
  /** CSS selector of the container the target must be inside. */
  within?: string;
  /** ARIA role for label targets. Default 'button'. */
  role?: 'button' | 'checkbox';
}

export type ShotAction =
  | { type: 'click'; target: ShotTarget; /** Skip silently when the target does not appear (e.g. the audio prompt when audio is already running). */ optional?: boolean }
  | { type: 'key'; code: string; holdMs?: number }
  | { type: 'wait'; ms: number };

export interface KiroPanel {
  id: string;
  title: string;
  /** Directory listed in the panel (repo-relative). */
  dir?: string;
  /** Only list entries whose path matches this regular expression source. */
  filter?: string;
  /** Command run for real; its output is shown (Requirement 5.10). */
  command?: string;
}

export interface ShotDefinition {
  id: string;
  /** 'app' drives the built app; 'kiro-tour' renders real repo listings and a real test run. */
  kind: 'app' | 'kiro-tour';
  viewport: Viewport;
  /** Relative to the preview server URL (which already includes the base path). */
  startUrl: string;
  actions: ShotAction[];
  /** Repo-relative path of the recorded clip. */
  outputPath: string;
  /** Emulate prefers-reduced-motion: reduce. */
  reducedMotion?: boolean;
  /** kiro-tour only. */
  panels?: KiroPanel[];
}

export const ACTION_TIMEOUT_MS = 5000;
export const RECORD_FPS = 30;
export const SHOT_DIR = 'assets-src/shots';
const DESKTOP: Viewport = { width: 1280, height: 720 };

// ---- Label lookup (pure) ----

export interface LabelContext {
  /** English dictionary from data/i18n.json. */
  en: Readonly<Record<string, string>>;
  /** Full text of docs/demo-script.md. */
  scriptText: string;
}

export type ResolvedTarget =
  | { kind: 'role'; role: 'button' | 'checkbox'; name: string; within?: string }
  | { kind: 'css'; selector: string; within?: string };

export type Resolution = { ok: true; value: ResolvedTarget } | { ok: false; reason: string };

export function resolveTarget(target: ShotTarget, ctx: LabelContext): Resolution {
  const role = target.role ?? 'button';
  const within = target.within;
  const l = target.label;
  if ('css' in l) {
    return { ok: true, value: { kind: 'css', selector: l.css, ...(within ? { within } : {}) } };
  }
  if ('i18n' in l) {
    const name = ctx.en[l.i18n];
    if (typeof name !== 'string' || name.length === 0) {
      return { ok: false, reason: `i18n key "${l.i18n}" is missing from data/i18n.json` };
    }
    return { ok: true, value: { kind: 'role', role, name, ...(within ? { within } : {}) } };
  }
  if ('script' in l) {
    if (!ctx.scriptText.includes(`"${l.script}"`)) {
      return { ok: false, reason: `label "${l.script}" is not listed in docs/demo-script.md` };
    }
    return { ok: true, value: { kind: 'role', role, name: l.script, ...(within ? { within } : {}) } };
  }
  const key = PICKER_LABEL_KEYS[l.instrument];
  if (!key || typeof ctx.en[key] !== 'string') {
    return { ok: false, reason: `instrument label key "${key}" is missing from data/i18n.json` };
  }
  return {
    ok: true,
    value: { kind: 'css', selector: `[data-instrument="${l.instrument}"]`, ...(within ? { within } : {}) },
  };
}

export interface LabelProblem {
  shotId: string;
  actionIndex: number;
  reason: string;
}

/** Resolves every click target of every shot; returns the ones that cannot be found. */
export function findMissingLabels(defs: readonly ShotDefinition[], ctx: LabelContext): LabelProblem[] {
  const out: LabelProblem[] = [];
  for (const d of defs) {
    d.actions.forEach((a, i) => {
      if (a.type !== 'click') return;
      const r = resolveTarget(a.target, ctx);
      if (!r.ok) out.push({ shotId: d.id, actionIndex: i, reason: r.reason });
    });
  }
  return out;
}

// ---- Definition validation (pure) ----

const REQUIRED_SHOT_IDS = [
  'hook',
  'settings-drawer',
  'instrument-switch',
  'two-hand-play',
  'three-instrument-limit',
  'learn-mode',
  'record-replay',
  'reduced-motion',
  'about',
  'kiro-tour',
] as const;

export function validateShotDefinition(d: ShotDefinition): string[] {
  const errs: string[] = [];
  const at = (m: string): void => void errs.push(`${d.id || '(no id)'}: ${m}`);
  if (!d.id) at('missing id');
  if (!(d.viewport.width > 0) || !(d.viewport.height > 0)) at('viewport must be positive');
  if (d.kind === 'app' && typeof d.startUrl !== 'string') at('missing startUrl');
  if (!d.outputPath.endsWith('.webm')) at('outputPath must end in .webm');
  if (d.actions.length === 0) at('needs at least one action');
  if (d.kind === 'kiro-tour' && !(d.panels && d.panels.length > 0)) at('kiro-tour needs panels');
  d.actions.forEach((a, i) => {
    if (a.type === 'wait' && !(a.ms > 0 && a.ms <= 60000)) at(`action ${i}: wait must be 1..60000 ms`);
    if (a.type === 'key' && !/^[A-Za-z0-9]+$/.test(a.code)) at(`action ${i}: invalid key code "${a.code}"`);
    if (a.type === 'key' && a.holdMs !== undefined && !(a.holdMs >= 0)) at(`action ${i}: invalid holdMs`);
  });
  return errs;
}

export function validateShotDefinitions(defs: readonly ShotDefinition[]): string[] {
  const errs = defs.flatMap(validateShotDefinition);
  const seen = new Set<string>();
  for (const d of defs) {
    if (seen.has(d.id)) errs.push(`${d.id}: duplicate shot id`);
    seen.add(d.id);
  }
  for (const id of REQUIRED_SHOT_IDS) {
    if (!seen.has(id)) errs.push(`${id}: required shot is not defined`);
  }
  return errs;
}

/** True when the shot presses keys, so it must contain instrument sound (Requirement 7.7). */
export function hasKeyPresses(d: ShotDefinition): boolean {
  return d.actions.some((a) => a.type === 'key' && a.code !== 'Escape' && a.code !== 'PageDown');
}

// ---- Action builders ----

const click = (label: LabelRef, within?: string, role?: 'button' | 'checkbox'): ShotAction => ({
  type: 'click',
  target: { label, ...(within ? { within } : {}), ...(role ? { role } : {}) },
});
const wait = (ms: number): ShotAction => ({ type: 'wait', ms });
const key = (code: string): ShotAction => ({ type: 'key', code });

/** Presses each key with a pause after it. */
function play(codes: readonly string[], gapMs: number): ShotAction[] {
  return codes.flatMap((c) => [key(c), wait(gapMs)]);
}

const SETTINGS = '#settings-panel';
const MODES = 'nav.modes';
const RECORD_BAR = '.record-bar';

const tapToStart = (): ShotAction => ({ ...click({ script: 'Tap to start' }), optional: true } as ShotAction);
const openSettings = (): ShotAction => click({ i18n: 'settings.open' });
const closeSettings = (): ShotAction => key('Escape');
const pick = (id: PickerKey): ShotAction => click({ instrument: id });

/** Selects `next` and then removes `prev`, so the Active_Set never exceeds its limit. */
const switchTo = (prev: PickerKey, next: PickerKey): ShotAction[] => [pick(next), pick(prev)];

const DRUM_GROOVE = ['Digit1', 'Digit2', 'Digit3', 'Digit2', 'Digit1', 'Digit3', 'Digit2', 'Digit3'];
const INSTRUMENT_ORDER: readonly PickerKey[] = [
  'drums', 'xylophone', 'flute', 'adungu', 'akogo', 'enkwanzi', 'ensaasi', 'endingidi',
];

function instrumentTour(): ShotAction[] {
  const out: ShotAction[] = [tapToStart(), wait(1500), ...play(['Digit1', 'Digit2'], 350)];
  for (let i = 1; i < INSTRUMENT_ORDER.length; i++) {
    out.push(...switchTo(INSTRUMENT_ORDER[i - 1], INSTRUMENT_ORDER[i]), wait(300), ...play(['Digit1', 'Digit2'], 350));
  }
  return out;
}

const def = (
  id: string,
  actions: ShotAction[],
  extra: Partial<ShotDefinition> = {},
): ShotDefinition => ({
  id,
  kind: 'app',
  viewport: DESKTOP,
  startUrl: '',
  actions,
  outputPath: `${SHOT_DIR}/${id}.webm`,
  ...extra,
});

export const SHOT_DEFINITIONS: readonly ShotDefinition[] = [
  def('hook', [
    tapToStart(),
    wait(1500),
    openSettings(),
    click({ i18n: 'settings.dancers.group' }, SETTINGS),
    click({ i18n: 'settings.singers' }, SETTINGS, 'checkbox'),
    closeSettings(),
    wait(500),
    ...play([...DRUM_GROOVE, ...DRUM_GROOVE, ...DRUM_GROOVE], 300),
    wait(2000),
  ]),
  def('settings-drawer', [
    tapToStart(),
    wait(1500),
    openSettings(),
    wait(1000),
    click({ i18n: 'settings.dancers.group' }, SETTINGS),
    wait(1000),
    click({ i18n: 'settings.who.female' }, SETTINGS),
    wait(1000),
    click({ i18n: 'settings.who.both' }, SETTINGS),
    click({ i18n: 'settings.motion.reduce' }, SETTINGS),
    wait(1000),
    click({ i18n: 'settings.motion.system' }, SETTINGS),
    wait(1000),
    closeSettings(),
    wait(500),
  ]),
  def('instrument-switch', [...instrumentTour(), wait(500)]),
  def('two-hand-play', [
    tapToStart(),
    wait(1500),
    ...switchTo('drums', 'xylophone'),
    wait(1000),
    // Left hand, then right hand, then both hands alternating (keys from src/lib/keymap.ts).
    ...play(['Digit1', 'KeyQ', 'KeyA', 'KeyZ', 'Digit2', 'KeyW'], 400),
    ...play(['Digit6', 'KeyY', 'KeyH', 'KeyN', 'Digit7', 'KeyU'], 400),
    ...play(['Digit1', 'Digit6', 'KeyQ', 'KeyY', 'KeyA', 'KeyH', 'KeyZ', 'KeyN'], 350),
    wait(1000),
  ]),
  def('three-instrument-limit', [
    tapToStart(),
    wait(1500),
    // Engoma / Engalabi is already active on start, so two more make three.
    pick('xylophone'),
    pick('adungu'),
    wait(800),
    ...play(['Digit1', 'KeyQ', 'KeyA', 'Digit6', 'KeyY', 'KeyH'], 350),
    pick('flute'),
    // The fourth pick shows the picker.limit toast; hold the shot while it is visible.
    wait(2500),
  ]),
  def('learn-mode', [
    tapToStart(),
    wait(1500),
    click({ script: 'Learn' }, MODES),
    wait(1500),
    click({ css: '.lesson-card button:not([disabled])' }),
    wait(5000),
    ...play(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit1', 'Digit2', 'Digit3'], 700),
    wait(3000),
  ]),
  def('record-replay', [
    tapToStart(),
    wait(1500),
    click({ i18n: 'transport.record' }, RECORD_BAR),
    ...play([...DRUM_GROOVE], 450),
    click({ i18n: 'transport.recordStop' }, RECORD_BAR),
    wait(800),
    click({ i18n: 'transport.play' }, RECORD_BAR),
    wait(5000),
    click({ i18n: 'transport.more' }, RECORD_BAR),
    wait(1500),
  ]),
  def(
    'reduced-motion',
    [
      tapToStart(),
      wait(1500),
      openSettings(),
      click({ i18n: 'settings.dancers.group' }, SETTINGS),
      click({ i18n: 'settings.motion.reduce' }, SETTINGS),
      closeSettings(),
      wait(500),
      ...play([...DRUM_GROOVE, ...DRUM_GROOVE], 300),
      wait(2000),
    ],
    { reducedMotion: true },
  ),
  def('about', [
    tapToStart(),
    click({ script: 'About' }, MODES),
    wait(2500),
    key('PageDown'),
    wait(2500),
    key('PageDown'),
    wait(2500),
    key('PageDown'),
    wait(2500),
  ]),
  {
    id: 'kiro-tour',
    kind: 'kiro-tour',
    viewport: DESKTOP,
    startUrl: '',
    outputPath: `${SHOT_DIR}/kiro-tour.webm`,
    panels: [
      { id: 'specs', title: 'Specs', dir: '.kiro/specs' },
      { id: 'steering', title: 'Steering', dir: '.kiro/steering' },
      { id: 'hooks', title: 'Hooks', dir: '.kiro/hooks' },
      { id: 'agents', title: 'Agents', dir: '.kiro/agents' },
      { id: 'pbt', title: 'Property tests', dir: 'src/lib', filter: '\\.p\\d\\d\\.test\\.ts$' },
      { id: 'test', title: 'npm run test', command: 'npm run test' },
    ],
    actions: [
      ...['specs', 'steering', 'hooks', 'agents', 'pbt', 'test'].flatMap((id) => [
        click({ css: `button[data-panel="${id}"]` }),
        wait(4000),
      ]),
    ],
  },
];
