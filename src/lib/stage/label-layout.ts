import type { ZoneKind } from '../instruments';
import { noteLabel, noteRangeLabel, SHAKER_GLYPH, zoneGlyph, type NotationMode } from './notation';

export interface TargetRect {
  targetId: string;
  freqHz?: number;
  zone?: ZoneKind;
  key?: string;
  rect: { x: number; y: number; w: number; h: number };
}

export const MIN_STICKER_PX = 10; // font-size floor (readable minimum)
export const MAX_STICKER_PX = 16; // font-size ceiling
export const MIN_TARGET_PX = 18; // smallest on-screen target (shorter side) with its own sticker
export const KEY_BADGE_RATIO = 0.65; // Key_Badge font size = primary * this ratio

export interface StickerPlacement {
  /** One or more merged targetIds; length 1 unless merged. */
  targetIds: string[];
  rect: { x: number; y: number; w: number; h: number };
  text: string;
  fontPx: number;
  keyBadge?: string;
  keyBadgeFontPx?: number;
}

type Rect = { x: number; y: number; w: number; h: number };

/** Shorter side at which fontPx reaches MAX_STICKER_PX. */
const FULL_SIZE_SIDE_PX = 48;
/** Max centre distance for a small target to merge into a neighbour. */
const MERGE_RADIUS_PX = MIN_TARGET_PX * 2;
/** Rough glyph advance as a fraction of font size. */
const CHAR_WIDTH_EM = 0.6;
const LINE_HEIGHT_EM = 1.2;
const PAD_PX = 4;

interface Entry {
  t: TargetRect;
  cx: number;
  cy: number;
  short: number;
  small: boolean;
  fontPx: number;
  text: string | null;
}

function validRect(r: Rect | undefined): r is Rect {
  return (
    !!r &&
    Number.isFinite(r.x) &&
    Number.isFinite(r.y) &&
    Number.isFinite(r.w) &&
    Number.isFinite(r.h) &&
    r.w > 0 &&
    r.h > 0
  );
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function fontFor(short: number): number {
  const f =
    MIN_STICKER_PX +
    ((short - MIN_TARGET_PX) * (MAX_STICKER_PX - MIN_STICKER_PX)) /
      (FULL_SIZE_SIDE_PX - MIN_TARGET_PX);
  return clamp(f, MIN_STICKER_PX, MAX_STICKER_PX);
}

// TODO(cultural-review): glyph and note text choices are TBC (see notation.ts).
function textFor(t: TargetRect, mode: NotationMode): string | null {
  const n = noteLabel(t.freqHz, mode);
  if (n !== null) return n;
  if (t.zone === 'shaker') return SHAKER_GLYPH;
  return t.zone ? zoneGlyph(t.zone) : null;
}

function boxFor(cx: number, cy: number, text: string, fontPx: number, badge?: string, badgePx?: number): Rect {
  let w = text.length * fontPx * CHAR_WIDTH_EM;
  if (badge && badgePx) w += badge.length * badgePx * CHAR_WIDTH_EM;
  w += PAD_PX;
  const h = fontPx * LINE_HEIGHT_EM + PAD_PX / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function dist(a: { cx: number; cy: number }, b: { cx: number; cy: number }): number {
  return Math.hypot(a.cx - b.cx, a.cy - b.cy);
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function mergedText(members: Entry[], mode: NotationMode): string | null {
  const freqs = members
    .map((m) => m.t.freqHz)
    .filter((f): f is number => typeof f === 'number' && Number.isFinite(f) && f > 0);
  if (freqs.length >= 2) {
    const r = noteRangeLabel(Math.min(...freqs), Math.max(...freqs), mode);
    if (r !== null) return r;
  }
  for (const m of members) if (m.text !== null) return m.text;
  return null;
}

/**
 * Deterministic label layout (same values in any order give the same output).
 * Pass 1 sizes and words every target, pass 2 merges or hides targets below
 * MIN_TARGET_PX, pass 3 drops any sticker that overlaps one already kept.
 * Never throws; degenerate rects are never shown as single stickers.
 */
export function layoutLabels(
  targets: readonly TargetRect[],
  opts: {
    likelyKeyboard: boolean;
    keyLabelOf: (targetId: string) => string | undefined;
    /** Note naming; 'off' keeps only the keyboard key (when likelyKeyboard). Default letters. */
    mode?: NotationMode;
  },
): StickerPlacement[] {
  try {
    const mode: NotationMode = opts.mode ?? 'letters';
    const keyOnly = mode === 'off';
    if (keyOnly && !opts.likelyKeyboard) return [];
    const keyOf = (t: TargetRect): string | undefined => {
      try {
        return opts.keyLabelOf(t.targetId) ?? t.key;
      } catch {
        return t.key;
      }
    };
    const sorted = [...targets].sort((a, b) => cmp(String(a.targetId), String(b.targetId)));

    // Pass 1: size and content.
    const entries: Entry[] = [];
    for (const t of sorted) {
      if (!t || !validRect(t.rect)) continue; // degenerate: hidden, never merged
      const short = Math.min(t.rect.w, t.rect.h);
      entries.push({
        t,
        cx: t.rect.x + t.rect.w / 2,
        cy: t.rect.y + t.rect.h / 2,
        short,
        small: short < MIN_TARGET_PX,
        fontPx: fontFor(short),
        text: keyOnly ? (keyOf(t) ?? null) : (textFor(t, mode) ?? (opts.likelyKeyboard ? (keyOf(t) ?? null) : null)),
      });
    }

    // Pass 2: merge small targets.
    const big = entries.filter((e) => !e.small);
    const groups = new Map<Entry, Entry[]>(); // seed -> members (seed first)
    for (const b of big) groups.set(b, [b]);
    const smallSeeds: Entry[] = [];
    for (const s of entries.filter((e) => e.small)) {
      let best: Entry | null = null;
      let bestD = Infinity;
      for (const b of big) {
        const d = dist(s, b);
        if (d <= MERGE_RADIUS_PX && d < bestD) {
          best = b;
          bestD = d;
        }
      }
      if (!best) {
        for (const seed of smallSeeds) {
          const d = dist(s, seed);
          if (d <= MERGE_RADIUS_PX && d < bestD) {
            best = seed;
            bestD = d;
          }
        }
      }
      if (best) {
        groups.get(best)!.push(s);
      } else {
        smallSeeds.push(s);
        groups.set(s, [s]);
      }
    }

    const candidates: StickerPlacement[] = [];
    for (const [seed, members] of groups) {
      if (seed.small && members.length < 2) continue; // lone small target: hidden
      const text = members.length === 1 ? seed.text : keyOnly ? null : mergedText(members, mode);
      if (text === null || text === '') continue;
      const ids = members.map((m) => m.t.targetId).sort(cmp);
      let cx = seed.cx;
      let cy = seed.cy;
      let fontPx = seed.fontPx;
      if (seed.small) {
        cx = members.reduce((s, m) => s + m.cx, 0) / members.length;
        cy = members.reduce((s, m) => s + m.cy, 0) / members.length;
        fontPx = MIN_STICKER_PX;
      }
      let badge: string | undefined;
      let badgePx: number | undefined;
      if (opts.likelyKeyboard && members.length === 1 && !keyOnly && text !== keyOf(seed.t)) {
        let label: string | undefined;
        try {
          label = opts.keyLabelOf(seed.t.targetId);
        } catch {
          label = undefined;
        }
        const assigned = label ?? seed.t.key;
        if (assigned) {
          badge = String(assigned);
          badgePx = fontPx * KEY_BADGE_RATIO;
        }
      }
      const p: StickerPlacement = {
        targetIds: ids,
        rect: boxFor(cx, cy, text, fontPx, badge, badgePx),
        text,
        fontPx,
      };
      if (badge !== undefined && badgePx !== undefined) {
        p.keyBadge = badge;
        p.keyBadgeFontPx = badgePx;
      }
      candidates.push(p);
    }

    // Pass 3: greedy collision drop in a fixed order.
    candidates.sort(
      (a, b) =>
        a.rect.y - b.rect.y || a.rect.x - b.rect.x || cmp(a.targetIds[0], b.targetIds[0]),
    );
    const kept: StickerPlacement[] = [];
    for (const c of candidates) {
      if (kept.every((k) => !overlaps(k.rect, c.rect))) kept.push(c);
    }
    return kept;
  } catch {
    return [];
  }
}
