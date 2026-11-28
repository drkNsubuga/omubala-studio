/**
 * Caption builder: pure helpers for line splitting, timing clamps, safe-area
 * math, contrast, and .srt format/parse. No I/O.
 * Requirements 9.1-9.7.
 */

export const MAX_CHARS_PER_LINE = 42;
export const MAX_LINES_PER_CUE = 2;
export const MIN_CUE_DURATION_MS = 1000;
export const MASTER_SAFE_AREA_PERCENT = 5;
export const VERTICAL_SAFE_AREA_PERCENT = 15;
export const MIN_CONTRAST_RATIO = 4.5;

export type Rgb = [number, number, number];

/** Caption renderer palette: light text on dark, opaque-enough backgrounds. */
export const CAPTION_TEXT_COLOR: Rgb = [255, 255, 255];
export const CAPTION_BACKGROUND_PALETTE: readonly Rgb[] = [
  [0, 0, 0],
  [10, 10, 20],
  [20, 16, 36],
  [26, 20, 40],
];

export interface Cue {
  text: string;
  startMs: number;
  endMs: number;
}

/**
 * Splits text into chunks of at most `maxLines` lines, each at most
 * `maxCharsPerLine` characters, breaking on word boundaries. A single word
 * longer than the line limit is hard-split. Word order is preserved.
 */
export function splitCaptionLines(
  text: string,
  maxCharsPerLine: number = MAX_CHARS_PER_LINE,
  maxLines: number = MAX_LINES_PER_CUE,
): string[][] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const lines: string[] = [];
  let current = '';
  for (let word of words) {
    while (word.length > maxCharsPerLine) {
      if (current) {
        lines.push(current);
        current = '';
      }
      lines.push(word.slice(0, maxCharsPerLine));
      word = word.slice(maxCharsPerLine);
    }
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const chunks: string[][] = [];
  for (let i = 0; i < lines.length; i += maxLines) {
    chunks.push(lines.slice(i, i + maxLines));
  }
  return chunks;
}

/** A cue is never shorter than `minMs`. */
export function clampCueDurationMs(rawSpanMs: number, minMs: number = MIN_CUE_DURATION_MS): number {
  return Math.max(rawSpanMs, minMs);
}

/** Margin in pixels, rounded up so it is never below `percent` of the height. */
export function safeAreaMarginPx(frameHeightPx: number, percent: number): number {
  return Math.ceil((frameHeightPx * percent) / 100);
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

/** WCAG 2.x contrast ratio, in the range 1..21. */
export function contrastRatio(fg: Rgb, bg: Rgb): number {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function formatTimestamp(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  const milli = total % 1000;
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(milli, 3)}`;
}

function parseTimestamp(ts: string): number {
  const match = /^(\d+):(\d{2}):(\d{2})[,.](\d{3})$/.exec(ts.trim());
  if (!match) throw new Error(`Invalid SRT timestamp: "${ts}"`);
  const [, h, m, s, ms] = match;
  return Number(h) * 3_600_000 + Number(m) * 60_000 + Number(s) * 1000 + Number(ms);
}

export function formatSrt(cues: readonly Cue[]): string {
  return cues
    .map(
      (cue, i) =>
        `${i + 1}\n${formatTimestamp(cue.startMs)} --> ${formatTimestamp(cue.endMs)}\n${cue.text}\n`,
    )
    .join('\n');
}

export function parseSrt(srt: string): Cue[] {
  const normalized = srt.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];
  return normalized.split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx < 0) throw new Error(`SRT block has no timing line: "${block}"`);
    const [start, end] = lines[timeIdx].split('-->');
    return {
      startMs: parseTimestamp(start),
      endMs: parseTimestamp(end),
      text: lines.slice(timeIdx + 1).join('\n'),
    };
  });
}

/** Disclosure cue spans the whole scene: its start to the end of the voice-over. */
export function disclosureCueSpan(sceneStartMs: number, voiceoverMs: number, text = ''): Cue {
  return { text, startMs: sceneStartMs, endMs: sceneStartMs + voiceoverMs };
}
