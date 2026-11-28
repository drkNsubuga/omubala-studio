// Media_Checker (Requirement 14). Pure threshold check plus a thin ffprobe/ffmpeg-driven main().
// Limits come from Requirements 8, 10, 12, 13 and docs/media/README.md (Media_Budget).
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export interface Measured {
  durationMs: number;
  widthPx: number;
  heightPx: number;
  fps: number;
  sizeBytes: number;
  lufs: number;
  truePeakDbtp: number;
  sampleRateHz: number;
}

export interface Limits {
  /** Inclusive [min, max]. */
  durationMs?: [number, number];
  widthPx?: number;
  heightPx?: number;
  fps?: number;
  /** Maximum size in bytes. */
  sizeBytes?: number;
  /** 'warning' for GIFs (14.4); default 'error'. */
  sizeSeverity?: 'error' | 'warning';
  /** Inclusive [min, max]. */
  lufs?: [number, number];
  /** Maximum true peak, e.g. -1. */
  truePeakDbtp?: number;
  sampleRateHz?: number;
}

export interface OutputResult {
  name: string;
  violations: string[];
  warnings: string[];
}

const outside = (v: number, [lo, hi]: [number, number]): boolean => !(v >= lo && v <= hi);

/** Reports exactly the metrics outside their limits. NaN measurements count as outside. */
export function checkOutput(name: string, measured: Measured, limits: Limits): OutputResult {
  const violations: string[] = [];
  const warnings: string[] = [];
  const m = measured;
  const l = limits;
  if (l.durationMs && outside(m.durationMs, l.durationMs)) {
    violations.push(`duration ${m.durationMs} ms outside ${l.durationMs[0]}-${l.durationMs[1]} ms`);
  }
  if (l.widthPx !== undefined && m.widthPx !== l.widthPx) {
    violations.push(`width ${m.widthPx} px, expected ${l.widthPx} px`);
  }
  if (l.heightPx !== undefined && m.heightPx !== l.heightPx) {
    violations.push(`height ${m.heightPx} px, expected ${l.heightPx} px`);
  }
  if (l.fps !== undefined && !(Math.abs(m.fps - l.fps) <= 0.01)) {
    violations.push(`frame rate ${m.fps} fps, expected ${l.fps} fps`);
  }
  if (l.sizeBytes !== undefined && !(m.sizeBytes <= l.sizeBytes)) {
    const msg = `size ${m.sizeBytes} bytes exceeds limit ${l.sizeBytes} bytes`;
    (l.sizeSeverity === 'warning' ? warnings : violations).push(msg);
  }
  if (l.lufs && outside(m.lufs, l.lufs)) {
    violations.push(`loudness ${m.lufs} LUFS outside ${l.lufs[0]} to ${l.lufs[1]} LUFS`);
  }
  if (l.truePeakDbtp !== undefined && !(m.truePeakDbtp <= l.truePeakDbtp)) {
    violations.push(`true peak ${m.truePeakDbtp} dBTP above ${l.truePeakDbtp} dBTP`);
  }
  if (l.sampleRateHz !== undefined && m.sampleRateHz !== l.sampleRateHz) {
    violations.push(`sample rate ${m.sampleRateHz} Hz, expected ${l.sampleRateHz} Hz`);
  }
  return { name, violations, warnings };
}

/** ok is false iff any output has a violation; warnings never affect ok. */
export function checkAllOutputs(
  outputs: readonly { name: string; measured: Measured; limits: Limits }[],
): { ok: boolean; results: OutputResult[] } {
  const results = outputs.map((o) => checkOutput(o.name, o.measured, o.limits));
  return { ok: results.every((r) => r.violations.length === 0), results };
}

const KB = 1024;
const MB = 1024 * KB;

const VIDEO_AUDIO = { fps: 30, sizeBytes: 20 * MB, lufs: [-15, -13] as [number, number], truePeakDbtp: -1, sampleRateHz: 48000 };
const gif = (min: number, max: number, extra: Limits = {}): Limits => ({
  durationMs: [min * 1000, max * 1000],
  sizeBytes: 5 * MB,
  sizeSeverity: 'warning',
  ...extra,
});
const image = (extra: Limits): Limits => ({ sizeBytes: 300 * KB, ...extra });

/**
 * Limits per output file name, from Requirements 8, 10, 12, 13 and docs/media/README.md.
 * Master_Video is under 180 s (8.2); the thumbnail is under 300 KB (12.3).
 */
export const OUTPUT_LIMITS: Readonly<Record<string, Limits>> = {
  'demo-master.mp4': { ...VIDEO_AUDIO, durationMs: [1, 179_999], widthPx: 1920, heightPx: 1080 },
  'demo-vertical.mp4': { ...VIDEO_AUDIO, durationMs: [30_000, 45_000], widthPx: 1080, heightPx: 1920 },
  'demo-thumbnail.png': image({ widthPx: 1280, heightPx: 720 }),
  'hero.gif': gif(8, 12, { widthPx: 720 }),
  'gif-two-hands.gif': gif(6, 8),
  'gif-arrange.gif': gif(8, 10),
  'gif-dancers.gif': gif(8, 10),
  // README says "10 s"; allow 1 s either side.
  'gif-learn.gif': gif(9, 11),
  'gif-record-loop.gif': gif(12, 15),
  'screenshot-stage-desktop.png': image({ widthPx: 1600, heightPx: 900 }),
  'screenshot-picker.png': image({ widthPx: 1000 }),
  'screenshot-about.png': image({ widthPx: 1000 }),
};

// ---------------------------------------------------------------------------
// I/O: ffprobe / ffmpeg measurement and CLI. Not exercised by unit tests.
// ---------------------------------------------------------------------------

function run(cmd: string, args: string[]): { stdout: string; stderr: string } {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * MB });
  if (r.error) {
    const code = (r.error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      throw new Error(`${cmd} not found. Install ffmpeg (includes ffprobe) and put it on PATH, e.g. https://ffmpeg.org/download.html`);
    }
    throw r.error;
  }
  return { stdout: r.stdout, stderr: r.stderr };
}

function parseRate(rate: string | undefined): number {
  if (!rate) return NaN;
  const [n, d] = rate.split('/').map(Number);
  return d ? n / d : n;
}

export function measureFile(path: string): Measured {
  const probe = JSON.parse(
    run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path]).stdout,
  ) as {
    format?: { duration?: string };
    streams?: { codec_type?: string; width?: number; height?: number; avg_frame_rate?: string; sample_rate?: string }[];
  };
  const video = probe.streams?.find((s) => s.codec_type === 'video');
  const audio = probe.streams?.find((s) => s.codec_type === 'audio');
  const measured: Measured = {
    durationMs: Math.round(Number(probe.format?.duration ?? NaN) * 1000),
    widthPx: video?.width ?? NaN,
    heightPx: video?.height ?? NaN,
    fps: parseRate(video?.avg_frame_rate),
    sizeBytes: statSync(path).size,
    lufs: NaN,
    truePeakDbtp: NaN,
    sampleRateHz: audio?.sample_rate ? Number(audio.sample_rate) : NaN,
  };
  if (audio) {
    const err = run('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-vn', '-af', 'loudnorm=print_format=json', '-f', 'null', '-']).stderr;
    const json = err.slice(err.lastIndexOf('{'), err.lastIndexOf('}') + 1);
    try {
      const l = JSON.parse(json) as { input_i?: string; input_tp?: string };
      measured.lufs = Number(l.input_i);
      measured.truePeakDbtp = Number(l.input_tp);
    } catch {
      // leave NaN; the checker reports it as outside the limit
    }
  }
  return measured;
}

/** Files produced by the Manual_Shot flow; skipped when absent. */
const OPTIONAL = new Set(['screenshot-stage-phone.png', 'banner.png']);

export function formatSummary(results: readonly OutputResult[]): string {
  const w = Math.max(6, ...results.map((r) => r.name.length));
  const lines = [`${'Output'.padEnd(w)}  Status  Details`];
  for (const r of results) {
    const status = r.violations.length ? 'FAIL' : r.warnings.length ? 'WARN' : 'OK';
    lines.push(`${r.name.padEnd(w)}  ${status.padEnd(6)}  ${[...r.violations, ...r.warnings].join('; ')}`);
  }
  return lines.join('\n');
}

function main(): void {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  const dirs = [join(root, 'dist-media'), join(root, 'docs', 'media')];
  const inputs: { name: string; measured: Measured; limits: Limits }[] = [];
  const missing: OutputResult[] = [];
  for (const [name, limits] of Object.entries(OUTPUT_LIMITS)) {
    const path = dirs.map((d) => join(d, name)).find((p) => existsSync(p));
    if (!path) {
      if (!OPTIONAL.has(name)) missing.push({ name, violations: ['file not found'], warnings: [] });
      continue;
    }
    inputs.push({ name, measured: measureFile(path), limits });
  }
  const { ok, results } = checkAllOutputs(inputs);
  const all = [...results, ...missing];
  console.log(formatSummary(all));
  if (!ok || missing.length > 0) {
    console.error('Media check failed.');
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
