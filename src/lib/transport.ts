/** Transport state machine and Space-key rule. Pure. */
export type TransportMode = 'idle' | 'recording' | 'playing' | 'paused';
export interface TransportState {
  mode: TransportMode;
  posMs: number;
  sinceMs: number;
}
export type TransportAction =
  | { type: 'record'; fromMs?: number }
  | { type: 'recordEnd' }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'toggle' }
  | { type: 'stop' }
  | { type: 'ended' };

export const IDLE: TransportState = { mode: 'idle', posMs: 0, sinceMs: 0 };

export function positionAt(s: TransportState, nowMs: number): number {
  return s.mode === 'playing' || s.mode === 'recording' ? s.posMs + Math.max(0, nowMs - s.sinceMs) : s.posMs;
}

export function transport(s: TransportState, a: TransportAction, nowMs: number): TransportState {
  switch (a.type) {
    case 'record':
      return { mode: 'recording', posMs: Number.isFinite(a.fromMs) ? (a.fromMs as number) : 0, sinceMs: nowMs };
    case 'recordEnd':
      return s.mode === 'recording' ? { mode: 'playing', posMs: positionAt(s, nowMs), sinceMs: nowMs } : s;
    case 'play':
      if (s.mode === 'idle') return { mode: 'playing', posMs: 0, sinceMs: nowMs };
      if (s.mode === 'paused') return { mode: 'playing', posMs: s.posMs, sinceMs: nowMs };
      return s;
    case 'pause':
      return s.mode === 'playing' ? { mode: 'paused', posMs: positionAt(s, nowMs), sinceMs: nowMs } : s;
    case 'toggle':
      if (s.mode === 'playing') return transport(s, { type: 'pause' }, nowMs);
      if (s.mode === 'idle' || s.mode === 'paused') return transport(s, { type: 'play' }, nowMs);
      return s;
    case 'stop':
      return { mode: 'idle', posMs: 0, sinceMs: nowMs };
    case 'ended':
      return s.mode === 'playing' ? { mode: 'idle', posMs: 0, sinceMs: nowMs } : s;
    default:
      return s;
  }
}

export interface SpaceInfo {
  code: string;
  repeat: boolean;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  shift: boolean;
  targetTag: string;
  targetRole: string | null;
  editable: boolean;
}

const BLOCK_TAGS = new Set(['button', 'a', 'input', 'select', 'textarea', 'summary']);
const BLOCK_ROLES = new Set(['button', 'tab', 'switch', 'menuitem', 'link', 'checkbox', 'radio', 'slider', 'spinbutton']);

export function spaceToggles(
  info: SpaceInfo,
  ctx: { mode: 'play' | 'learn' | 'about'; arranging: boolean; recording: boolean },
): boolean {
  if (info.code !== 'Space' || info.repeat || info.ctrl || info.alt || info.meta || info.shift) return false;
  if (ctx.mode !== 'play' || ctx.arranging || ctx.recording) return false;
  if (info.editable || BLOCK_TAGS.has(info.targetTag.toLowerCase())) return false;
  if (info.targetRole && BLOCK_ROLES.has(info.targetRole)) return false;
  return true;
}

export function formatTakePosition(posMs: number, durationMs: number): string {
  const fmt = (ms: number) => {
    const s = Math.floor(Math.max(0, ms) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const d = Math.max(0, durationMs);
  return `${fmt(Math.min(posMs, d))} / ${fmt(d)}`;
}
