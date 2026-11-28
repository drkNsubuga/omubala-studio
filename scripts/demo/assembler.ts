// Assembler: builds Master_Video, Vertical_Cutdown, thumbnail, GIFs and screenshots with ffmpeg
// (Requirements 6.3-6.5, 7.8, 8, 9, 10, 11, 12, 13, 15.6).
//
// Layout: pure helpers (ffmpeg argument builders, ASS/caption builders, parsers) come first and never
// touch the file system or a child process. All I/O sits below the "I/O" banner and runs only from
// buildAll / main. Intermediate files go to .demo-cache/assemble (git-ignored); outputs go to
// dist-media/; only files named in docs/media/README.md are copied to docs/media/.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  END_CARD_MIN_MS_MASTER,
  END_CARD_MIN_MS_VERTICAL,
  VERTICAL_OUT_HEIGHT,
  VERTICAL_OUT_WIDTH,
  computeReframeRect,
  filterCopyList,
  selectVerticalScenes,
  validateEndCardConfig,
  type CropRegion,
  type ReframeRect,
} from './assembler-plan';
import {
  CAPTION_BACKGROUND_PALETTE,
  CAPTION_TEXT_COLOR,
  MASTER_SAFE_AREA_PERCENT,
  VERTICAL_SAFE_AREA_PERCENT,
  clampCueDurationMs,
  formatSrt,
  safeAreaMarginPx,
  splitCaptionLines,
  type Cue,
  type Rgb,
} from './caption-builder';
import {
  MAX_CUT_GAP_MS,
  TARGET_LUFS,
  TARGET_TRUE_PEAK_DB,
  buildCutList,
  instrumentDuckGainDb,
  loudnormFilterArgs,
} from './mix';
import { retryUntilUnderBudget, type RetryStep } from './retry-budget';
import { MANUAL_SHOTS, SHOT_PENDING_TEXT, checkReleaseReady, type ShotEntry } from './shot-manifest';
import { SHOT_DEFINITIONS } from './shot-definitions';
import { loadStoryScript, findMissingShotRefs, type Scene, type StoryScript } from './story-schema';
import { checkTotalDuration, computeDurations, computeStartTimes } from './timeline';
import { DEFAULT_RATE, computeScriptHash, createFsTtsCache } from './tts-cache';
import { DEFAULT_PROVIDER_ID, PIPER_PROVIDER_ID, defaultVoiceIdFor } from './tts-provider';

// ---------- Constants ----------

export const OUTPUT_FPS = 30;
export const MASTER_DIM = { width: 1920, height: 1080 } as const;
export const VERTICAL_DIM = { width: VERTICAL_OUT_WIDTH, height: VERTICAL_OUT_HEIGHT } as const;
export const END_CARD_SHOT_REF = 'end-card';
export const VIDEO_BUDGET_BYTES = 20 * 1024 * 1024;
export const IMAGE_BUDGET_BYTES = 300 * 1024;
export const GIF_BUDGET_BYTES = 5 * 1024 * 1024;
export const MASTER_MAX_MS = 179_000;
export const VERTICAL_MIN_MS = 30_000;
export const VERTICAL_MAX_MS = 45_000;
/** Zoom-in factor used to make a visible change at a cut inside a long Scene (Requirement 8.6). */
export const CUT_ZOOM = 1.12;
/** Pinned caption for the Vertical_Cutdown (Requirement 10.8). */
export const VERTICAL_DISCLOSURE_TEXT = 'Instrument names and tunings: TBC';
/** Thumbnail text (Requirement 12.2). */
export const THUMBNAIL_TITLE = 'Omubala Studio';
export const THUMBNAIL_SUBTITLE = 'Eight Ugandan instruments. Offline.';
/**
 * Nominal loudness assumptions for the static instrument duck. The Assembler does not measure
 * stems, so these are planning values; the sidechain compressor adds dynamic ducking on top.
 */
export const NOMINAL_VOICE_LUFS = -16;
export const NOMINAL_INSTRUMENT_LUFS = -16;
export const VOICE_MARGIN_DB = 8;
/** AAC can overshoot, so the loudnorm true-peak target keeps 0.5 dB headroom below the -1 dBTP limit. */
export const NORMALISE_TRUE_PEAK_DB = TARGET_TRUE_PEAK_DB - 0.5;

export const INSTALL_MESSAGE =
  'ffmpeg was not found on PATH. Install it and run again:\n' +
  '  Windows: winget install Gyan.FFmpeg   (or choco install ffmpeg)\n' +
  '  macOS:   brew install ffmpeg\n' +
  '  Linux:   sudo apt install ffmpeg\n' +
  'Then check with: ffmpeg -version';

/** Optional per-shot 9:16 crop regions in source pixels (Requirement 10.5). Empty means centred. */
export const CROP_REGIONS: Readonly<Record<string, CropRegion>> = {};

export interface GifSpec {
  file: string;
  shotId: string;
  /** Inclusive duration range from docs/media/README.md, in seconds. */
  minSec: number;
  maxSec: number;
  /** Target duration in seconds, inside [minSec, maxSec]. */
  targetSec: number;
  widthPx: number;
  /** 'start' takes the first targetSec of the clip, 'end' takes the last. */
  from: 'start' | 'end';
}

export const GIF_SPECS: readonly GifSpec[] = [
  { file: 'hero.gif', shotId: 'hook', minSec: 8, maxSec: 12, targetSec: 10, widthPx: 720, from: 'start' },
  { file: 'gif-two-hands.gif', shotId: 'two-hand-play', minSec: 6, maxSec: 8, targetSec: 7, widthPx: 640, from: 'start' },
  { file: 'gif-arrange.gif', shotId: 'settings-drawer', minSec: 8, maxSec: 10, targetSec: 9, widthPx: 640, from: 'start' },
  { file: 'gif-dancers.gif', shotId: 'hook', minSec: 8, maxSec: 10, targetSec: 9, widthPx: 640, from: 'end' },
  { file: 'gif-learn.gif', shotId: 'learn-mode', minSec: 9, maxSec: 11, targetSec: 10, widthPx: 640, from: 'start' },
  { file: 'gif-record-loop.gif', shotId: 'record-replay', minSec: 12, maxSec: 15, targetSec: 13, widthPx: 640, from: 'start' },
];

export interface ScreenshotSpec {
  file: string;
  shotId: string;
  widthPx: number;
  /** Omit to keep the aspect ratio. */
  heightPx?: number;
  /** Frame position: seconds from the start, or negative for seconds before the end. */
  atSec: number;
}

export const SCREENSHOT_SPECS: readonly ScreenshotSpec[] = [
  { file: 'screenshot-stage-desktop.png', shotId: 'hook', widthPx: 1600, heightPx: 900, atSec: -1.5 },
  { file: 'screenshot-picker.png', shotId: 'three-instrument-limit', widthPx: 1000, atSec: -1.2 },
  { file: 'screenshot-about.png', shotId: 'about', widthPx: 1000, atSec: 2 },
];

// ---------- Pure helpers ----------

export interface Dim {
  width: number;
  height: number;
}

export const sec = (ms: number): string => (ms / 1000).toFixed(3);

/** File names in the first column of the docs/media/README.md table. */
export function parseReadmeNames(markdown: string): string[] {
  const names: string[] = [];
  const re = /^\|\s*`([^`]+)`/gm;
  for (let m = re.exec(markdown); m; m = re.exec(markdown)) names.push(m[1]);
  return names;
}

/** Duration of a PCM WAV in ms, or NaN when the header cannot be read. */
export function parseWavDurationMs(wav: Uint8Array): number {
  if (wav.length < 44) return NaN;
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const tag = (o: number): string => String.fromCharCode(wav[o], wav[o + 1], wav[o + 2], wav[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return NaN;
  let rate = 0;
  let frameBytes = 0;
  let pos = 12;
  while (pos + 8 <= wav.length) {
    const id = tag(pos);
    const size = v.getUint32(pos + 4, true);
    if (id === 'fmt ') {
      const channels = v.getUint16(pos + 10, true);
      rate = v.getUint32(pos + 12, true);
      frameBytes = channels * (v.getUint16(pos + 22, true) / 8);
    } else if (id === 'data') {
      const available = wav.length - (pos + 8);
      const bytes = size === 0xffffffff || size > available ? available : size;
      return rate > 0 && frameBytes > 0 ? (bytes / frameBytes / rate) * 1000 : NaN;
    }
    pos += 8 + size + (size % 2);
  }
  return NaN;
}

export function escapeAssText(text: string): string {
  return text.replace(/[{}]/g, '').replace(/\r?\n/g, '\\N');
}

export function assColor(rgb: Rgb): string {
  const h = (n: number): string => n.toString(16).padStart(2, '0').toUpperCase();
  return `&H00${h(rgb[2])}${h(rgb[1])}${h(rgb[0])}`;
}

export function assTime(ms: number): string {
  const cs = Math.max(0, Math.round(ms / 10));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
}

export interface AssStyle {
  fontSize: number;
  /** ASS numpad alignment: 2 bottom centre, 5 middle centre, 8 top centre. */
  alignment: 2 | 5 | 8;
  marginV: number;
  /** Opaque box behind the text (BorderStyle 3) with `outlinePx` of padding. */
  box: boolean;
  outlinePx: number;
  text: Rgb;
  background: Rgb;
}

export interface AssEvent {
  startMs: number;
  endMs: number;
  /** Already ASS-escaped text; may contain override tags such as {\fs60}. */
  text: string;
}

/** Minimal ASS script; PlayRes equals the output size so sizes and margins are in output pixels. */
export function buildAss(dim: Dim, style: AssStyle, events: readonly AssEvent[]): string {
  const bg = assColor(style.background);
  const lines = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${dim.width}`,
    `PlayResY: ${dim.height}`,
    'WrapStyle: 0',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,Arial,${style.fontSize},${assColor(style.text)},${assColor(style.text)},${bg},${bg},0,0,0,0,100,100,0,0,${style.box ? 3 : 1},${style.box ? style.outlinePx : 0},0,${style.alignment},${Math.round(dim.width * 0.05)},${Math.round(dim.width * 0.05)},${style.marginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ...events.map((e) => `Dialogue: 0,${assTime(e.startMs)},${assTime(e.endMs)},Default,,0,0,0,,${e.text}`),
    '',
  ];
  return lines.join('\n');
}

/** Caption style for a video: light text on an opaque dark box, kept inside the safe area (9.4, 9.5). */
export function captionStyle(dim: Dim): AssStyle {
  const vertical = dim.height > dim.width;
  const outlinePx = vertical ? 14 : 12;
  const percent = vertical ? VERTICAL_SAFE_AREA_PERCENT : MASTER_SAFE_AREA_PERCENT;
  return {
    fontSize: vertical ? 52 : 44,
    alignment: 2,
    // The box grows `outlinePx` past the text, so the margin includes it.
    marginV: safeAreaMarginPx(dim.height, percent) + outlinePx,
    box: true,
    outlinePx,
    text: CAPTION_TEXT_COLOR,
    background: CAPTION_BACKGROUND_PALETTE[1],
  };
}

export function cuesToAssEvents(cues: readonly Cue[]): AssEvent[] {
  return cues.map((c) => ({ startMs: c.startMs, endMs: c.endMs, text: escapeAssText(c.text) }));
}

/**
 * Caption_Track cues from each Scene's voice-over, in the video's own timeline (9.2, 9.3, 9.7).
 * Chunks (max 2 lines of 42 chars) share the voice-over span in proportion to their length, and each
 * lasts at least 1 s unless the Scene ends first. Disclosure Scenes use the same rule, so their whole
 * voice-over (which carries the TBC wording) is on screen for its full span.
 */
export function buildCaptionCues(
  scenes: readonly Scene[],
  startsMs: readonly number[],
  durationsMs: readonly number[],
  voiceMs: readonly (number | undefined)[],
): Cue[] {
  const cues: Cue[] = [];
  scenes.forEach((scene, i) => {
    const hasVoice = scene.voiceover.trim() !== '';
    const text = hasVoice ? scene.voiceover : scene.caption;
    if (text.trim() === '') return;
    const sceneStart = startsMs[i];
    const sceneEnd = sceneStart + durationsMs[i];
    const span = hasVoice ? (voiceMs[i] ?? durationsMs[i]) : durationsMs[i];
    const chunks = splitCaptionLines(text);
    const totalChars = chunks.reduce((n, c) => n + c.join(' ').length, 0) || 1;
    let cursor = sceneStart;
    for (const chunk of chunks) {
      const joined = chunk.join('\n');
      const raw = (span * chunk.join(' ').length) / totalChars;
      const end = Math.min(cursor + clampCueDurationMs(raw), sceneEnd);
      if (end > cursor) cues.push({ text: joined, startMs: cursor, endMs: end });
      cursor = end;
    }
  });
  return cues;
}

export interface SubSegment {
  /** Absolute start in the video timeline. */
  startMs: number;
  durationMs: number;
  /** Offset from the start of the Scene (the shot is played from here). */
  offsetInSceneMs: number;
  /** Alternates at every cut, so each cut changes the picture (8.6). */
  zoom: boolean;
}

/** Splits a Scene at the cuts that fall inside it. Zoom flips at every cut in the global cut list. */
export function splitSceneByCuts(sceneStartMs: number, sceneDurationMs: number, cuts: readonly number[]): SubSegment[] {
  const end = sceneStartMs + sceneDurationMs;
  const inside = cuts.filter((c) => c > sceneStartMs && c < end);
  const bounds = [sceneStartMs, ...inside, end];
  const out: SubSegment[] = [];
  for (let i = 0; i + 1 < bounds.length; i++) {
    const start = bounds[i];
    out.push({
      startMs: start,
      durationMs: bounds[i + 1] - start,
      offsetInSceneMs: start - sceneStartMs,
      zoom: cuts.filter((c) => c <= start).length % 2 === 1,
    });
  }
  return out;
}

const X264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', String(OUTPUT_FPS)];

export interface ClipSegmentSpec {
  input: string;
  seekMs: number;
  durationMs: number;
  dim: Dim;
  zoom: boolean;
  crop?: ReframeRect;
  output: string;
}

/**
 * One shot slice normalised to the output size without altering aspect ratio (padding added), at
 * 30 fps; the last frame is held if the clip is shorter than requested (6.5, 8.1).
 */
export function buildClipSegmentArgs(s: ClipSegmentSpec): string[] {
  const vf: string[] = [];
  if (s.crop) {
    const r = (n: number): number => Math.round(n);
    vf.push(`crop=${r(s.crop.width)}:${r(s.crop.height)}:${r(s.crop.x)}:${r(s.crop.y)}`);
  }
  if (s.zoom) vf.push(`crop=iw/${CUT_ZOOM}:ih/${CUT_ZOOM}`);
  vf.push(
    `scale=${s.dim.width}:${s.dim.height}:force_original_aspect_ratio=decrease:flags=lanczos`,
    `pad=${s.dim.width}:${s.dim.height}:(ow-iw)/2:(oh-ih)/2:color=black`,
    'setsar=1',
    `fps=${OUTPUT_FPS}`,
    `tpad=stop_mode=clone:stop_duration=${sec(s.durationMs)}`,
  );
  return [
    '-ss', sec(s.seekMs), '-i', s.input, '-t', sec(s.durationMs),
    '-vf', vf.join(','), ...X264, '-crf', '16', '-an', s.output,
  ];
}

export interface CardSegmentSpec {
  dim: Dim;
  durationMs: number;
  /** Alternate background so a long card still changes on screen at each cut. */
  alt: boolean;
  assFile: string;
  output: string;
}

export function buildCardSegmentArgs(s: CardSegmentSpec): string[] {
  const colour = s.alt ? '0x1b1238' : '0x0b0818';
  return [
    '-f', 'lavfi', '-i', `color=c=${colour}:s=${s.dim.width}x${s.dim.height}:r=${OUTPUT_FPS}:d=${sec(s.durationMs)}`,
    '-vf', `ass=${s.assFile}`, ...X264, '-crf', '16', '-t', sec(s.durationMs), '-an', s.output,
  ];
}

export function buildConcatList(files: readonly string[]): string {
  return files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n') + '\n';
}

export interface AudioSceneSpec {
  durationMs: number;
  /** ffmpeg input index of the voice-over WAV. */
  voiceInput?: number;
  /** ffmpeg input index of the instrument audio (Audio_Capture WAV or Manual_Shot audio). */
  instrumentInput?: number;
  /** Delay before the instrument audio starts, from the start of the shot. */
  instrumentDelayMs?: number;
}

/**
 * Filter graph: per Scene, duck the instrument under the voice-over (static gain from mix.ts plus a
 * sidechain compressor), mix, then concatenate Scenes. No music bed or other audio is added (8.3, 8.4).
 * Output label: [aout].
 */
export function buildAudioFilterGraph(scenes: readonly AudioSceneSpec[]): string {
  const duck = instrumentDuckGainDb(NOMINAL_VOICE_LUFS, NOMINAL_INSTRUMENT_LUFS, VOICE_MARGIN_DB);
  const fmt = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
  const parts: string[] = [];
  scenes.forEach((s, i) => {
    const d = sec(s.durationMs);
    if (s.voiceInput !== undefined) {
      parts.push(`[${s.voiceInput}:a]${fmt},apad=whole_dur=${d},atrim=0:${d}[vo${i}]`);
    } else {
      parts.push(`anullsrc=r=48000:cl=stereo,atrim=0:${d}[vo${i}]`);
    }
    if (s.instrumentInput === undefined) {
      parts.push(`[vo${i}]anull[sc${i}]`);
      return;
    }
    const delay = Math.max(0, Math.round(s.instrumentDelayMs ?? 0));
    parts.push(
      `[${s.instrumentInput}:a]${fmt},adelay=${delay}|${delay},volume=${duck}dB,apad=whole_dur=${d},atrim=0:${d}[in${i}]`,
      `[vo${i}]asplit=2[voa${i}][vob${i}]`,
      `[in${i}][vob${i}]sidechaincompress=threshold=0.03:ratio=6:attack=10:release=250[du${i}]`,
      `[voa${i}][du${i}]amix=inputs=2:duration=longest:normalize=0[sc${i}]`,
    );
  });
  const labels = scenes.map((_, i) => `[sc${i}]`).join('');
  parts.push(`${labels}concat=n=${scenes.length}:v=0:a=1[aout]`);
  return parts.join(';');
}

export interface LoudnormMeasurement {
  input_i: string;
  input_tp: string;
  input_lra: string;
  input_thresh: string;
  target_offset: string;
}

/** Reads the JSON block that loudnorm prints on stderr (last `{...}`). Returns null if absent. */
export function parseLoudnormJson(stderr: string): LoudnormMeasurement | null {
  const end = stderr.lastIndexOf('}');
  const start = stderr.lastIndexOf('{', end);
  if (start < 0 || end < start) return null;
  try {
    const o = JSON.parse(stderr.slice(start, end + 1)) as Partial<LoudnormMeasurement>;
    const keys: (keyof LoudnormMeasurement)[] = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'];
    return keys.every((k) => typeof o[k] === 'string') ? (o as LoudnormMeasurement) : null;
  } catch {
    return null;
  }
}

/** Measurement filter (pass 1). */
export function loudnormMeasureFilter(): string {
  return `${loudnormFilterArgs(TARGET_LUFS, NORMALISE_TRUE_PEAK_DB)}:print_format=json`;
}

/** Linear normalisation filter using pass-1 measurements (pass 2). */
export function loudnormApplyFilter(m: LoudnormMeasurement): string {
  return (
    `${loudnormFilterArgs(TARGET_LUFS, NORMALISE_TRUE_PEAK_DB)}` +
    `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
    `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`
  );
}

export interface FinalEncodeSpec {
  concatList: string;
  audioWav: string;
  /** ASS files burned in order (captions first, then any pinned caption). */
  assFiles: readonly string[];
  totalMs: number;
  crf: number;
  output: string;
}

export function buildFinalEncodeArgs(s: FinalEncodeSpec): string[] {
  const vf = [...s.assFiles.map((f) => `ass=${f}`), 'format=yuv420p'].join(',');
  return [
    '-f', 'concat', '-safe', '0', '-i', s.concatList, '-i', s.audioWav,
    '-vf', vf, ...X264.map((a) => (a === 'veryfast' ? 'medium' : a)), '-crf', String(s.crf),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', sec(s.totalMs),
    '-movflags', '+faststart', s.output,
  ];
}

/** CRF ladder for the 20 MB retry: higher CRF means a lower bitrate (8.8, 10.7). */
export function crfForAttempt(attempt: number): number {
  return 23 + attempt * 3;
}

export interface GifParams {
  fps: number;
  colors: number;
  widthPx: number;
}

export const GIF_START: GifParams = { fps: 15, colors: 256, widthPx: 0 };
const GIF_FPS_STEPS = [12, 10, 8] as const;
const GIF_COLOR_STEPS = [128, 64, 32] as const;
const GIF_WIDTH_FACTORS = [0.8, 0.65, 0.5] as const;

/**
 * Parameters for retry step `step` (0 fps, 1 colours, 2 width), attempt 1..3. Each step keeps the
 * reductions of the earlier steps, so the order is frame rate, then colours, then width (13.5).
 */
export function gifParamsFor(baseWidthPx: number, step: 0 | 1 | 2, attempt: number): GifParams {
  const i = Math.min(Math.max(attempt, 1), 3) - 1;
  const fps = step === 0 ? GIF_FPS_STEPS[i] : GIF_FPS_STEPS[2];
  const colors = step === 0 ? 256 : step === 1 ? GIF_COLOR_STEPS[i] : GIF_COLOR_STEPS[2];
  const widthPx = step === 2 ? Math.round(baseWidthPx * GIF_WIDTH_FACTORS[i]) : baseWidthPx;
  return { fps, colors, widthPx };
}

export function buildGifArgs(input: string, seekMs: number, durationMs: number, p: GifParams, output: string): string[] {
  const vf =
    `fps=${p.fps},scale=${p.widthPx}:-1:flags=lanczos,split[a][b];` +
    `[a]palettegen=max_colors=${p.colors}[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`;
  return ['-ss', sec(seekMs), '-i', input, '-t', sec(durationMs), '-filter_complex', vf, '-loop', '0', output];
}

/** Still image args; `colors` of 0 writes a normal PNG, otherwise a palette-reduced PNG (12.4, 13.6). */
export function buildStillArgs(
  input: string,
  atMs: number,
  size: { widthPx: number; heightPx?: number },
  colors: number,
  output: string,
  assFile?: string,
): string[] {
  const scale = `scale=${size.widthPx}:${size.heightPx ?? -1}:flags=lanczos`;
  const overlay = assFile ? `,ass=${assFile}` : '';
  const vf = colors > 0 ? `${scale}${overlay},split[a][b];[a]palettegen=max_colors=${colors}[p];[b][p]paletteuse` : `${scale}${overlay}`;
  return ['-ss', sec(atMs), '-i', input, '-frames:v', '1', colors > 0 ? '-filter_complex' : '-vf', vf, output];
}

export const STILL_COLOR_STEPS = [128, 64, 32, 16] as const;

/** Frame position in ms from a spec value; negative values count back from the clip end. */
export function resolveStillTimeMs(atSec: number, clipDurationMs: number): number {
  const ms = atSec < 0 ? clipDurationMs + atSec * 1000 : atSec * 1000;
  return Math.max(0, Math.min(ms, Math.max(0, clipDurationMs - 100)));
}

/** GIF start and length in ms inside a clip. Shorter clips give shorter GIFs; the caller warns. */
export function planGifWindow(spec: GifSpec, clipDurationMs: number): { startMs: number; durationMs: number } {
  const durationMs = Math.min(spec.targetSec * 1000, clipDurationMs);
  const startMs = spec.from === 'end' ? Math.max(0, clipDurationMs - durationMs) : 0;
  return { startMs, durationMs };
}

export interface EndCardContent {
  repo: string;
  live: string;
  credits: string[];
  tbc: string;
}

/** Text lines for the end card from data/about.json and the single URL config (11.1, 11.2). */
export function endCardLines(content: EndCardContent): { text: string; size: number }[] {
  return [
    { text: 'Omubala Studio', size: 96 },
    { text: 'Play your heritage.', size: 64 },
    { text: `Try it: ${content.live}`, size: 40 },
    { text: `Source: ${content.repo}`, size: 40 },
    ...content.credits.map((c) => ({ text: c, size: 32 })),
    { text: content.tbc, size: 32 },
  ];
}

// ---------- I/O (runs only from buildAll / main) ----------

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT_DIR = join(ROOT, 'dist-media');
const WORK_DIR = join(ROOT, '.demo-cache', 'assemble');
const DOCS_MEDIA = join(ROOT, 'docs', 'media');

interface ManifestShot extends ShotEntry {
  audioPath?: string;
  audioStartMs?: number;
}

function fileSize(path: string): number {
  return statSync(path).size;
}

function ffmpeg(args: readonly string[], opts: { info?: boolean } = {}): string {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', opts.info ? 'info' : 'error', '-y', ...args], {
    cwd: WORK_DIR,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  if (r.error) throw new Error(`ffmpeg could not run: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`ffmpeg failed (exit ${r.status}): ${(r.stderr ?? '').split('\n').slice(-12).join('\n')}`);
  return r.stderr ?? '';
}

function requireFfmpeg(): void {
  const r = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (r.error || r.status !== 0) throw new Error(INSTALL_MESSAGE);
}

function hasAudioStream(file: string): boolean {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', file], {
    encoding: 'utf8',
  });
  return !r.error && r.status === 0 && r.stdout.trim().length > 0;
}

function abs(repoPath: string): string {
  return join(ROOT, repoPath);
}

function loadManifest(): ManifestShot[] {
  const path = abs('assets-src/shots.json');
  let list: ManifestShot[] = [];
  if (existsSync(path)) {
    try {
      list = JSON.parse(readFileSync(path, 'utf8')) as ManifestShot[];
    } catch {
      throw new Error('assets-src/shots.json is not valid JSON. Run `npm run demo:shots` again.');
    }
  }
  const ids = new Set(list.map((e) => e.id));
  for (const m of MANUAL_SHOTS) if (!ids.has(m.id)) list.push({ ...m });
  // File presence on disk decides status for every entry (6.2).
  return list.map((e) => ({ ...e, status: existsSync(abs(e.path)) ? 'present' : 'missing' }));
}

interface VoiceInfo {
  wav?: string;
  ms?: number;
}

/** Reads voice-over WAVs from the TTS_Cache only; the Assembler makes no TTS call (3.5). */
async function loadVoiceOvers(story: StoryScript): Promise<Map<string, VoiceInfo>> {
  const cache = createFsTtsCache(join(ROOT, '.demo-cache'));
  const primary = (process.env.DEMO_TTS_PROVIDER || DEFAULT_PROVIDER_ID).trim().toLowerCase();
  const providerIds = [primary];
  if ((process.env.DEMO_TTS_FALLBACK || '').trim().toLowerCase() === PIPER_PROVIDER_ID) providerIds.push(PIPER_PROVIDER_ID);
  const out = new Map<string, VoiceInfo>();
  for (const scene of story.scenes) {
    if (scene.voiceover.trim() === '') {
      out.set(scene.id, {});
      continue;
    }
    let found: Uint8Array | null = null;
    for (const id of providerIds) {
      const req = { text: scene.voiceover, voiceId: defaultVoiceIdFor(primary, process.env), rate: DEFAULT_RATE };
      const hit = await cache.get(computeScriptHash(req, id));
      if (hit) {
        found = hit.bytes;
        break;
      }
    }
    if (!found) throw new Error(`No cached voice-over for Scene "${scene.id}". Run \`npm run demo:tts\` first.`);
    const wav = `voice_${scene.id}.wav`;
    writeFileSync(join(WORK_DIR, wav), found);
    out.set(scene.id, { wav, ms: parseWavDurationMs(found) });
  }
  return out;
}

interface SceneAsset {
  scene: Scene;
  /** Resolved clip, or undefined for a built-in card. */
  shot?: ManifestShot;
  endCard: boolean;
  pending: boolean;
  voice: VoiceInfo;
}

interface VideoResult {
  path: string;
  /** Concatenated picture without captions, for the thumbnail. */
  rawVideo: string;
  startsMs: number[];
  totalMs: number;
}

function cardAss(dim: Dim, lines: readonly { text: string; size: number }[]): string {
  const k = dim.width / 1920;
  const body = lines.map((l) => `{\\fs${Math.round(l.size * k)}}${escapeAssText(l.text)}`).join('\\N\\N');
  const style: AssStyle = {
    fontSize: Math.round(40 * k),
    alignment: 5,
    marginV: 0,
    box: false,
    outlinePx: 0,
    text: CAPTION_TEXT_COLOR,
    background: CAPTION_BACKGROUND_PALETTE[0],
  };
  return buildAss(dim, style, [{ startMs: 0, endMs: 3_600_000, text: body }]);
}

function renderVideo(
  kind: 'master' | 'vertical',
  assets: readonly SceneAsset[],
  endCard: EndCardContent,
): VideoResult {
  const dim: Dim = kind === 'master' ? MASTER_DIM : VERTICAL_DIM;
  const endMin = kind === 'master' ? END_CARD_MIN_MS_MASTER : END_CARD_MIN_MS_VERTICAL;
  const scenes = assets.map((a) => a.scene);
  const voiceMap = new Map(assets.map((a) => [a.scene.id, a.voice.ms] as const));
  const base = computeDurations(scenes, new Map([...voiceMap].filter((e): e is [string, number] => e[1] !== undefined)));
  const durations = base.map((d, i) => (assets[i].endCard ? Math.max(d, endMin) : d));
  const starts = computeStartTimes(durations);
  const total = durations.reduce((a, b) => a + b, 0);
  const cuts = buildCutList(starts, durations, MAX_CUT_GAP_MS);

  // Picture: one encoded slice per Scene piece, then a stream-copy concat.
  const segFiles: string[] = [];
  assets.forEach((a, i) => {
    const subs = splitSceneByCuts(starts[i], durations[i], cuts);
    let assFile: string | undefined;
    if (!a.shot || a.pending) {
      const lines = a.endCard
        ? endCardLines(endCard)
        : [
            { text: SHOT_PENDING_TEXT, size: 96 },
            { text: a.scene.shotRef, size: 48 },
          ];
      assFile = `${kind}_card_${i}.ass`;
      writeFileSync(join(WORK_DIR, assFile), cardAss(dim, lines));
    }
    subs.forEach((sub, j) => {
      const out = `${kind}_seg_${i}_${j}.mp4`;
      if (assFile) {
        ffmpeg(buildCardSegmentArgs({ dim, durationMs: sub.durationMs, alt: sub.zoom, assFile, output: out }));
      } else if (a.shot) {
        const shot = a.shot;
        const clipMs = shot.durationMs > 0 ? shot.durationMs : Number.POSITIVE_INFINITY;
        const def = SHOT_DEFINITIONS.find((d) => d.id === shot.id);
        const srcW = def?.viewport.width ?? 1280;
        const srcH = def?.viewport.height ?? 720;
        const crop = kind === 'vertical' ? computeReframeRect(srcW, srcH, CROP_REGIONS[shot.id]) : undefined;
        ffmpeg(
          buildClipSegmentArgs({
            input: abs(shot.path),
            seekMs: Math.min(sub.offsetInSceneMs, Math.max(0, clipMs - 200)),
            durationMs: sub.durationMs,
            dim,
            zoom: sub.zoom,
            crop,
            output: out,
          }),
        );
      }
      segFiles.push(out);
    });
  });
  const listFile = `${kind}_concat.txt`;
  writeFileSync(join(WORK_DIR, listFile), buildConcatList(segFiles));
  const rawVideo = `${kind}_raw.mp4`;
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', rawVideo]);

  // Captions: .srt beside the video, ASS burned in.
  const cues = buildCaptionCues(scenes, starts, durations, assets.map((a) => a.voice.ms));
  writeFileSync(join(OUT_DIR, `demo-${kind}.srt`), formatSrt(cues));
  const capAss = `${kind}_captions.ass`;
  writeFileSync(join(WORK_DIR, capAss), buildAss(dim, captionStyle(dim), cuesToAssEvents(cues)));
  const assFiles = [capAss];
  if (kind === 'vertical') {
    const pinned = `${kind}_pinned.ass`;
    const pinStyle: AssStyle = {
      ...captionStyle(dim),
      fontSize: 40,
      alignment: 8,
      marginV: safeAreaMarginPx(dim.height, VERTICAL_SAFE_AREA_PERCENT),
    };
    writeFileSync(join(WORK_DIR, pinned), buildAss(dim, pinStyle, [{ startMs: 0, endMs: total, text: escapeAssText(VERTICAL_DISCLOSURE_TEXT) }]));
    assFiles.push(pinned);
  }

  // Audio: voice-over over the instrument, no music, two-pass loudnorm (8.5).
  const inputs: string[] = [];
  const specs: AudioSceneSpec[] = assets.map((a, i) => {
    const spec: AudioSceneSpec = { durationMs: durations[i] };
    if (a.voice.wav) {
      spec.voiceInput = inputs.length;
      inputs.push(a.voice.wav);
    }
    const shot = a.shot;
    if (shot && !a.pending) {
      if (shot.audioPath && existsSync(abs(shot.audioPath))) {
        spec.instrumentInput = inputs.length;
        inputs.push(abs(shot.audioPath));
        spec.instrumentDelayMs = shot.audioStartMs ?? 0;
      } else if (shot.kind === 'manual' && /\.(mp4|mov|webm|m4a|wav)$/i.test(shot.path) && hasAudioStream(abs(shot.path))) {
        spec.instrumentInput = inputs.length;
        inputs.push(abs(shot.path));
      }
    }
    return spec;
  });
  const mixWav = `${kind}_mix.wav`;
  const mixArgs = inputs.flatMap((f) => ['-i', f]);
  ffmpeg([...mixArgs, '-filter_complex', buildAudioFilterGraph(specs), '-map', '[aout]', '-ar', '48000', '-c:a', 'pcm_s16le', mixWav]);
  const measured = parseLoudnormJson(
    ffmpeg(['-i', mixWav, '-af', loudnormMeasureFilter(), '-f', 'null', '-'], { info: true }),
  );
  if (!measured) throw new Error(`Could not measure loudness for the ${kind} audio`);
  const normWav = `${kind}_norm.wav`;
  ffmpeg(['-i', mixWav, '-af', loudnormApplyFilter(measured), '-ar', '48000', '-c:a', 'pcm_s16le', normWav]);

  // Final encode, re-encoded at lower bitrate until at or below 20 MB (8.7, 8.8, 10.7).
  const result = budgeted(`${kind}_final`, join(OUT_DIR, `demo-${kind}.mp4`), VIDEO_BUDGET_BYTES, 1, 4, 'mp4', (path, _s, attempt) => {
    ffmpeg(buildFinalEncodeArgs({ concatList: listFile, audioWav: normWav, assFiles, totalMs: total, crf: crfForAttempt(attempt), output: path }));
  });
  if (!result.ok) {
    throw new Error(`demo-${kind}.mp4 is ${result.bytes} bytes after the lowest bitrate; the limit is ${VIDEO_BUDGET_BYTES} bytes`);
  }
  return { path: join(OUT_DIR, `demo-${kind}.mp4`), rawVideo: join(WORK_DIR, rawVideo), startsMs: starts, totalMs: total };
}

/**
 * Encodes once, then retries via retryUntilUnderBudget. `encode(path, step, attempt)` with step 0 and
 * attempt 0 is the first encode. Keeps the smallest result at `out` (also on failure).
 */
function budgeted(
  tag: string,
  out: string,
  budgetBytes: number,
  steps: number,
  attemptsPerStep: number,
  ext: string,
  encode: (path: string, step: number, attempt: number) => void,
): { ok: boolean; bytes: number } {
  const tries: { path: string; bytes: number }[] = [];
  const run = (step: number, attempt: number): number => {
    const path = join(WORK_DIR, `${tag}_try_${step}_${attempt}.${ext}`);
    encode(path, step, attempt);
    const bytes = fileSize(path);
    tries.push({ path, bytes });
    return bytes;
  };
  const initial = run(0, 0);
  const ladder: RetryStep[] = Array.from({ length: steps }, (_, s) => ({ estimateBytes: (attempt: number) => run(s, attempt) }));
  const result = retryUntilUnderBudget(initial, budgetBytes, ladder, attemptsPerStep);
  const best = result.ok ? tries[tries.length - 1] : tries.reduce((a, b) => (b.bytes < a.bytes ? b : a));
  copyFileSync(best.path, out);
  for (const t of tries) rmSync(t.path, { force: true });
  return { ok: result.ok, bytes: best.bytes };
}

function buildThumbnail(master: VideoResult, hook: Scene | undefined): string {
  const dim: Dim = { width: 1280, height: 720 };
  const style: AssStyle = {
    fontSize: 84,
    alignment: 2,
    marginV: 90,
    box: true,
    outlinePx: 16,
    text: CAPTION_TEXT_COLOR,
    background: CAPTION_BACKGROUND_PALETTE[1],
  };
  const body = `${escapeAssText(THUMBNAIL_TITLE)}\\N{\\fs44}${escapeAssText(THUMBNAIL_SUBTITLE)}`;
  writeFileSync(join(WORK_DIR, 'thumb.ass'), buildAss(dim, style, [{ startMs: 0, endMs: 3_600_000, text: body }]));
  const at = (hook ? master.startsMs[0] : 0) + (hook?.thumbnailTimestampMs ?? 0);
  const out = join(OUT_DIR, 'demo-thumbnail.png');
  const r = budgeted('thumb', out, IMAGE_BUDGET_BYTES - 1, 1, STILL_COLOR_STEPS.length, 'png', (path, _s, attempt) => {
    const colors = attempt === 0 ? 0 : STILL_COLOR_STEPS[attempt - 1];
    ffmpeg(buildStillArgs(master.rawVideo, at, { widthPx: 1280, heightPx: 720 }, colors, path, 'thumb.ass'));
  });
  if (!r.ok) throw new Error(`demo-thumbnail.png is ${r.bytes} bytes; the limit is under ${IMAGE_BUDGET_BYTES} bytes`);
  return 'demo-thumbnail.png';
}

function buildGif(spec: GifSpec, shot: ManifestShot): string {
  const clipMs = shot.durationMs > 0 ? shot.durationMs : spec.targetSec * 1000;
  const { startMs, durationMs } = planGifWindow(spec, clipMs);
  if (durationMs < spec.minSec * 1000) {
    console.warn(`  warning: ${spec.file}: clip "${spec.shotId}" is ${(clipMs / 1000).toFixed(1)} s, below the ${spec.minSec} s minimum for this GIF`);
  }
  const out = join(OUT_DIR, spec.file);
  const r = budgeted(`gif_${spec.file}`, out, GIF_BUDGET_BYTES - 1, 3, 3, 'gif', (path, step, attempt) => {
    const p = attempt === 0 ? { ...GIF_START, widthPx: spec.widthPx } : gifParamsFor(spec.widthPx, step as 0 | 1 | 2, attempt);
    ffmpeg(buildGifArgs(abs(shot.path), startMs, durationMs, p, path));
  });
  if (!r.ok) console.warn(`  warning: ${spec.file} is ${(r.bytes / 1048576).toFixed(2)} MB after all reductions; keeping the smallest (limit 5 MB)`);
  return spec.file;
}

function buildScreenshot(spec: ScreenshotSpec, shot: ManifestShot): string {
  const clipMs = shot.durationMs > 0 ? shot.durationMs : 3000;
  const at = resolveStillTimeMs(spec.atSec, clipMs);
  const out = join(OUT_DIR, spec.file);
  const r = budgeted(`shot_${spec.file}`, out, IMAGE_BUDGET_BYTES - 1, 1, STILL_COLOR_STEPS.length, 'png', (path, _s, attempt) => {
    const colors = attempt === 0 ? 0 : STILL_COLOR_STEPS[attempt - 1];
    ffmpeg(buildStillArgs(abs(shot.path), at, { widthPx: spec.widthPx, heightPx: spec.heightPx }, colors, path));
  });
  if (!r.ok) throw new Error(`${spec.file} is ${r.bytes} bytes; the limit is under ${IMAGE_BUDGET_BYTES} bytes`);
  return spec.file;
}

function loadEndCard(story: StoryScript): EndCardContent {
  const about = JSON.parse(readFileSync(abs('data/about.json'), 'utf8')) as {
    credits?: { name: string; licence?: string }[];
    consultant?: string | null;
  };
  const credits = (about.credits ?? []).map((c) => `Dancer models and animations: ${c.name}${c.licence ? ` (${c.licence.split(' (')[0]})` : ''}`);
  // A consultant is named only when data/about.json confirms one (culture-and-ethics steering).
  if (about.consultant) credits.push(`Cultural consultant: ${about.consultant}`);
  return {
    repo: story.urls.repo,
    live: story.urls.live,
    credits,
    tbc: 'Names, tunings and lessons: TBC until reviewed by Ugandan musicians',
  };
}

export async function buildAll(opts: { release: boolean }): Promise<void> {
  requireFfmpeg();
  const story = loadStoryScript(JSON.parse(readFileSync(abs('docs/demo-story.json'), 'utf8')) as unknown);

  const urlCheck = validateEndCardConfig(story.urls);
  if (!urlCheck.ok) throw new Error(`End card needs a non-empty URL. Missing: ${urlCheck.missing.join(', ')}`);

  mkdirSync(WORK_DIR, { recursive: true });
  mkdirSync(OUT_DIR, { recursive: true });

  // Shots: a Scene whose shot id is not in the manifest is an error (1.6); a missing file gets a card (6.3).
  const manifest = loadManifest();
  const byId = new Map(manifest.map((m) => [m.id, m] as const));
  const unknown = findMissingShotRefs(story.scenes, new Set([...byId.keys(), END_CARD_SHOT_REF]));
  if (unknown.length > 0) {
    throw new Error(unknown.map((u) => `Scene "${u.sceneId}" references missing Shot id "${u.shotRef}"`).join('\n'));
  }
  for (const m of manifest) {
    if (m.status === 'missing') console.log(`Shot missing: ${m.path}${m.instructions ? `\n  ${m.instructions}` : ''}`);
  }
  const release = checkReleaseReady(manifest, opts.release);
  if (!release.ok) throw new Error(`--release: missing shots: ${release.missing.join(', ')}`);

  const voices = await loadVoiceOvers(story);
  const assets: SceneAsset[] = story.scenes.map((scene) => {
    const endCard = scene.shotRef === END_CARD_SHOT_REF;
    const shot = endCard ? undefined : byId.get(scene.shotRef);
    return { scene, shot, endCard, pending: !endCard && shot?.status !== 'present', voice: voices.get(scene.id) ?? {} };
  });
  const pendingScenes = assets.filter((a) => a.pending).map((a) => a.scene.id);
  if (pendingScenes.length > 0) {
    if (opts.release) throw new Error(`--release: placeholder cards would appear in Scenes: ${pendingScenes.join(', ')}`);
    console.log(`Placeholder "${SHOT_PENDING_TEXT}" cards used in Scenes: ${pendingScenes.join(', ')}`);
  }

  const baseDurations = computeDurations(
    story.scenes,
    new Map([...voices].flatMap(([id, v]) => (v.ms === undefined ? [] : [[id, v.ms] as [string, number]]))),
  );
  const total = checkTotalDuration(baseDurations, MASTER_MAX_MS, story.scenes.map((s) => s.id));
  if (!total.ok) {
    throw new Error(`Total duration ${total.totalMs} ms exceeds ${MASTER_MAX_MS} ms. Longest Scenes: ${total.longest.map((l) => `${l.sceneId} (${l.ms} ms)`).join(', ')}`);
  }

  const endCard = loadEndCard(story);
  const generated: string[] = [];

  console.log('Building Master_Video ...');
  const master = renderVideo('master', assets, endCard);
  generated.push('demo-master.mp4', 'demo-master.srt');

  // Vertical_Cutdown: eligible Scenes only, hook first and cta last (10.1, 10.4).
  const eligible = new Set(selectVerticalScenes(story.scenes).map((s) => s.id));
  const verticalAssets = assets.filter((a) => eligible.has(a.scene.id));
  const first = verticalAssets[0]?.scene.beat;
  const last = verticalAssets[verticalAssets.length - 1]?.scene.beat;
  if (first !== 'hook' || last !== 'cta') throw new Error('Vertical_Cutdown must start with the hook Scene and end with the cta Scene');
  const vBase = computeDurations(
    verticalAssets.map((a) => a.scene),
    new Map([...voices].flatMap(([id, v]) => (v.ms === undefined ? [] : [[id, v.ms] as [string, number]]))),
  ).reduce((a, b) => a + b, 0);
  if (vBase < VERTICAL_MIN_MS || vBase > VERTICAL_MAX_MS) {
    throw new Error(`Vertical_Cutdown would be ${vBase} ms; it must be ${VERTICAL_MIN_MS} to ${VERTICAL_MAX_MS} ms. Adjust the eligible Scenes or voice-over text.`);
  }
  console.log('Building Vertical_Cutdown ...');
  renderVideo('vertical', verticalAssets, endCard);
  generated.push('demo-vertical.mp4', 'demo-vertical.srt');

  console.log('Building thumbnail ...');
  generated.push(buildThumbnail(master, story.scenes.find((s) => s.beat === 'hook')));

  for (const spec of GIF_SPECS) {
    const shot = byId.get(spec.shotId);
    if (!shot || shot.status !== 'present') {
      console.warn(`  skipping ${spec.file}: shot "${spec.shotId}" is not available`);
      continue;
    }
    console.log(`Building ${spec.file} ...`);
    generated.push(buildGif(spec, shot));
  }
  for (const spec of SCREENSHOT_SPECS) {
    const shot = byId.get(spec.shotId);
    if (!shot || shot.status !== 'present') {
      console.warn(`  skipping ${spec.file}: shot "${spec.shotId}" is not available`);
      continue;
    }
    console.log(`Building ${spec.file} ...`);
    generated.push(buildScreenshot(spec, shot));
  }

  // Copy only the files named in docs/media/README.md (15.6).
  const readmeNames = parseReadmeNames(readFileSync(join(DOCS_MEDIA, 'README.md'), 'utf8'));
  mkdirSync(DOCS_MEDIA, { recursive: true });
  const copied = filterCopyList(generated, readmeNames);
  for (const name of copied) copyFileSync(join(OUT_DIR, name), join(DOCS_MEDIA, name));
  console.log(`Wrote ${generated.length} files to dist-media/; copied ${copied.length} to docs/media/: ${copied.join(', ')}`);
}

async function main(): Promise<void> {
  await buildAll({ release: process.argv.includes('--release') });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
