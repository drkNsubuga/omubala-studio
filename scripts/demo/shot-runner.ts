// Playwright driver for Automated_Shots (Requirements 5, 7.2, 7.5 to 7.7, 13.6).
// Pure helpers come first; all browser, file and process I/O lives in the functions below `main`'s banner.
// Nothing here touches src/: the audio hook is injected with page.addInitScript.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Locator, Page } from 'playwright';
import {
  CAPTURE_GLOBAL,
  CAPTURE_SAMPLE_RATE_HZ,
  SILENCE_THRESHOLD_DBFS,
  checkAudioVideoOffset,
  detectSilence,
  encodeWav,
  installCaptureHook,
} from './audio-capture';
import {
  ACTION_TIMEOUT_MS,
  RECORD_FPS,
  SHOT_DEFINITIONS,
  findMissingLabels,
  hasKeyPresses,
  resolveTarget,
  validateShotDefinitions,
  type KiroPanel,
  type LabelContext,
  type ResolvedTarget,
  type ShotDefinition,
} from './shot-definitions';
import { MANUAL_SHOTS, resolveManualShotStatus, type ShotEntry } from './shot-manifest';

// ---------- Pure helpers ----------

/** Automated_Shot manifest record: ShotEntry plus audio-alignment data for the Assembler. */
export interface AutomatedShotRecord extends ShotEntry {
  kind: 'automated';
  /** Repo-relative WAV of the captured Web Audio (only when the shot has key presses). */
  audioPath?: string;
  /** When Audio_Capture started, in ms from the start of the video. */
  audioStartMs?: number;
  /** Measured gap between the first key press and the first audible sample, in ms. */
  audioOffsetMs?: number;
  fps: number;
}

/** Thrown when an action cannot find its target in time (Requirement 5.5). */
export class ShotActionError extends Error {
  constructor(
    readonly shotId: string,
    readonly actionIndex: number,
    detail: string,
  ) {
    super(`shot "${shotId}" action ${actionIndex}: ${detail}`);
    this.name = 'ShotActionError';
  }
}

/** Thrown when a shot with key presses captured no audio above -60 dBFS (Requirement 7.7). */
export class SilentShotError extends Error {
  constructor(readonly shotId: string) {
    super(`shot "${shotId}": captured audio is silent (no sample above ${SILENCE_THRESHOLD_DBFS} dBFS)`);
    this.name = 'SilentShotError';
  }
}

export function stripAnsi(s: string): string {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Time in ms of the first sample above the threshold across channels, or null when silent. */
export function findOnsetMs(pcm: readonly Float32Array[], sampleRateHz: number, thresholdDbfs: number): number | null {
  const limit = Math.pow(10, thresholdDbfs / 20);
  let first = Infinity;
  for (const ch of pcm) {
    for (let i = 0; i < ch.length && i < first; i++) {
      if (Math.abs(ch[i]) > limit) {
        first = i;
        break;
      }
    }
  }
  return Number.isFinite(first) ? (first / sampleRateHz) * 1000 : null;
}

export interface KiroPanelContent {
  panel: KiroPanel;
  lines: string[];
}

/** HTML for the Kiro tour page: one tab button per panel; clicking a tab shows its panel. */
export function buildKiroTourHtml(panels: readonly KiroPanelContent[]): string {
  const tabs = panels
    .map((p, i) => `<button type="button" data-panel="${escapeHtml(p.panel.id)}"${i === 0 ? ' class="on"' : ''}>${escapeHtml(p.panel.title)}</button>`)
    .join('');
  const bodies = panels
    .map(
      (p, i) =>
        `<section id="panel-${escapeHtml(p.panel.id)}"${i === 0 ? '' : ' hidden'}><h2>${escapeHtml(p.panel.dir ?? p.panel.command ?? p.panel.title)}</h2><pre>${escapeHtml(p.lines.join('\n'))}</pre></section>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Kiro tour</title>
<style>
body{margin:0;background:#0b0818;color:#f3efe6;font:20px/1.4 ui-monospace,Consolas,monospace;padding:24px}
nav{display:flex;gap:12px;margin-bottom:20px}
button{background:#1a1433;color:inherit;border:1px solid #6b5fa8;border-radius:8px;padding:10px 16px;font:inherit;cursor:pointer}
button.on{border-color:#ffd166}
h2{font-size:22px;color:#ffd166;margin:0 0 12px}
pre{white-space:pre-wrap;margin:0}
</style>
<nav>${tabs}</nav>${bodies}
<script>
document.querySelectorAll('button[data-panel]').forEach(function(b){b.addEventListener('click',function(){
document.querySelectorAll('button[data-panel]').forEach(function(x){x.classList.toggle('on',x===b)});
document.querySelectorAll('section').forEach(function(s){s.hidden=s.id!=='panel-'+b.dataset.panel});
})});
</script></html>`;
}

/** Last lines of a test run, which carry the real pass count (Requirement 5.10). */
export function tailLines(text: string, count: number): string[] {
  const lines = stripAnsi(text).split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines.slice(-count);
}

/** Merges new records into an existing manifest by id; keeps the other entries. */
export function mergeManifest(existing: readonly ShotEntry[], updates: readonly ShotEntry[]): ShotEntry[] {
  const byId = new Map(existing.map((e) => [e.id, e] as const));
  for (const u of updates) byId.set(u.id, u);
  return [...byId.values()];
}

// ---------- I/O (everything below runs only from main) ----------

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MANIFEST_PATH = join(ROOT, 'assets-src', 'shots.json');
const PREVIEW_PORT = 4173;
const NAVIGATION_TIMEOUT_MS = 30000;

/** Only the app's own page is loaded during init; hardware hints make the device tier 'high' so the 3D Stage loads. */
const DEVICE_HINTS = `(() => {
  const set = (k, v) => { try { Object.defineProperty(navigator, k, { get: () => v }); } catch (_) {} };
  set('hardwareConcurrency', 8);
  set('deviceMemory', 8);
})();`;

function loadLabelContext(): LabelContext {
  const i18n = JSON.parse(readFileSync(join(ROOT, 'data', 'i18n.json'), 'utf8')) as { en: Record<string, string> };
  return { en: i18n.en, scriptText: readFileSync(join(ROOT, 'docs', 'demo-script.md'), 'utf8') };
}

function locate(page: Page, t: ResolvedTarget): Locator {
  const scope = t.within ? page.locator(t.within).first() : page;
  return t.kind === 'role' ? scope.getByRole(t.role, { name: t.name, exact: true }) : scope.locator(t.selector).first();
}

function listDir(dir: string, filter?: string): string[] {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return [`(missing: ${dir})`];
  const re = filter ? new RegExp(filter) : null;
  const out: string[] = [];
  const walk = (d: string, depth: number): void => {
    for (const name of readdirSync(d).sort()) {
      if (name === 'node_modules') continue;
      const p = join(d, name);
      const rel = p.slice(ROOT.length + 1).replace(/\\/g, '/');
      const isDir = statSync(p).isDirectory();
      if (re) {
        if (isDir) walk(p, depth + 1);
        else if (re.test(rel)) out.push(rel);
      } else {
        out.push(`${'  '.repeat(depth)}${name}${isDir ? '/' : ''}`);
        if (isDir && depth < 1) walk(p, depth + 1);
      }
    }
  };
  walk(abs, 0);
  return out.length ? out : [`(empty: ${dir})`];
}

function buildPanels(panels: readonly KiroPanel[]): KiroPanelContent[] {
  return panels.map((panel) => {
    if (panel.command) {
      // Real run: the count shown is whatever this run produced.
      const r = spawnSync(panel.command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 600000 });
      if (r.status !== 0) {
        throw new Error(`Kiro tour: "${panel.command}" exited with ${r.status}. Fix the tests before recording.`);
      }
      return { panel, lines: ['$ ' + panel.command, ...tailLines(`${r.stdout}\n${r.stderr}`, 14)] };
    }
    return { panel, lines: panel.dir ? listDir(panel.dir, panel.filter) : [] };
  });
}

async function startPreview(): Promise<{ url: string; close: () => Promise<void> }> {
  const { preview } = await import('vite');
  const server = await preview({
    root: ROOT,
    preview: { port: PREVIEW_PORT, strictPort: true, host: '127.0.0.1' },
    logLevel: 'error',
  });
  const url = server.resolvedUrls?.local[0] ?? `http://127.0.0.1:${PREVIEW_PORT}/`;
  return { url, close: () => server.close() };
}

async function runAction(page: Page, def: ShotDefinition, index: number, ctx: LabelContext, t0: number, presses: number[]): Promise<void> {
  const a = def.actions[index];
  try {
    if (a.type === 'wait') {
      await page.waitForTimeout(a.ms);
    } else if (a.type === 'key') {
      presses.push(Date.now() - t0);
      await page.keyboard.down(a.code);
      await page.waitForTimeout(a.holdMs ?? 60);
      await page.keyboard.up(a.code);
    } else {
      const r = resolveTarget(a.target, ctx);
      if (!r.ok) throw new Error(r.reason);
      const loc = locate(page, r.value);
      if (a.optional) {
        // Skip only when the prompt is absent; a visible but unhandled prompt invalidates the shot.
        try {
          await loc.waitFor({ state: 'visible', timeout: 1000 });
        } catch {
          return;
        }
        await loc.click({ timeout: ACTION_TIMEOUT_MS });
        await loc.waitFor({ state: 'hidden', timeout: ACTION_TIMEOUT_MS });
      } else {
        await loc.click({ timeout: ACTION_TIMEOUT_MS });
      }
    }
  } catch (e) {
    throw new ShotActionError(def.id, index, e instanceof Error ? e.message.split('\n')[0] : String(e));
  }
}

/** Decodes the recorded WebM/Opus in a scratch page with the browser's own decoder. */
async function decodeCapture(scratch: Page, base64: string): Promise<{ pcm: Float32Array[]; sampleRateHz: number }> {
  const res = await scratch.evaluate(async (b64: string) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ctx = new AudioContext({ sampleRate: 48000 });
    const buf = await ctx.decodeAudioData(bytes.buffer);
    const channels: string[] = [];
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const u8 = new Uint8Array(buf.getChannelData(c).slice().buffer);
      let s = '';
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
      channels.push(btoa(s));
    }
    const rate = buf.sampleRate;
    await ctx.close();
    return { channels, rate };
  }, base64);
  const pcm = res.channels.map((b) => {
    const buf = Buffer.from(b, 'base64');
    return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  });
  return { pcm, sampleRateHz: res.rate };
}

async function recordShot(
  browser: import('playwright').Browser,
  def: ShotDefinition,
  baseUrl: string,
  ctx: LabelContext,
  tourPanels?: readonly KiroPanelContent[],
): Promise<AutomatedShotRecord> {
  const outAbs = join(ROOT, def.outputPath);
  const tmpDir = join(ROOT, '.demo-cache', 'video', def.id);
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });
  mkdirSync(dirname(outAbs), { recursive: true });

  // A fresh context has empty storage; the explicit clear below also covers a reused origin (Requirement 5.4).
  const context = await browser.newContext({
    viewport: def.viewport,
    recordVideo: { dir: tmpDir, size: def.viewport },
    serviceWorkers: 'block',
    reducedMotion: def.reducedMotion ? 'reduce' : 'no-preference',
  });
  const t0 = Date.now();
  const page = await context.newPage();
  page.setDefaultTimeout(ACTION_TIMEOUT_MS);
  page.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS);
  const presses: number[] = [];
  let audioStartMs: number | undefined;
  let capturedB64: string | undefined;
  const wantsAudio = def.kind === 'app' && hasKeyPresses(def);
  try {
    if (def.kind === 'app') {
      await page.addInitScript(DEVICE_HINTS);
      await page.addInitScript(installCaptureHook());
      await page.goto(new URL(def.startUrl, baseUrl).href, { waitUntil: 'load' });
      await page.evaluate(async () => {
        localStorage.clear();
        sessionStorage.clear();
        const dbs = (await indexedDB.databases?.()) ?? [];
        for (const d of dbs) if (d.name) indexedDB.deleteDatabase(d.name);
      });
      await page.reload({ waitUntil: 'load' });
      if (wantsAudio) {
        await page.evaluate((g: string) => (window as unknown as Record<string, { start(): void }>)[g].start(), CAPTURE_GLOBAL);
        audioStartMs = Date.now() - t0;
      }
    } else {
      await page.setContent(buildKiroTourHtml(tourPanels ?? buildPanels(def.panels ?? [])));
    }

    for (let i = 0; i < def.actions.length; i++) await runAction(page, def, i, ctx, t0, presses);

    if (wantsAudio) {
      const r = await page.evaluate(
        (g: string) => (window as unknown as Record<string, { stop(): Promise<{ base64: string }> }>)[g].stop(),
        CAPTURE_GLOBAL,
      );
      capturedB64 = r.base64;
    }
  } finally {
    await page.close();
    await context.close();
  }
  const rawVideo = readdirSync(tmpDir).find((f) => f.endsWith('.webm'));
  if (!rawVideo) throw new Error(`shot "${def.id}": Playwright produced no video file`);
  rmSync(outAbs, { force: true });
  renameSync(join(tmpDir, rawVideo), outAbs);
  // Wall-clock time overstates the clip (setup and close are not filmed); use the real length.
  const durationMs = probeDurationMs(outAbs) ?? Date.now() - t0;

  const record: AutomatedShotRecord = {
    id: def.id,
    kind: 'automated',
    path: def.outputPath,
    durationMs,
    status: 'present',
    keyPressTimestampsMs: presses,
    // Playwright's encoder has a fixed frame rate; the Assembler normalises clips to RECORD_FPS.
    fps: RECORD_FPS,
  };

  if (wantsAudio) {
    if (!capturedB64) throw new SilentShotError(def.id);
    const scratch = await browser.newPage();
    let decoded: { pcm: Float32Array[]; sampleRateHz: number };
    try {
      decoded = await decodeCapture(scratch, capturedB64);
    } finally {
      await scratch.close();
    }
    if (decoded.pcm.every((c) => detectSilence(c, SILENCE_THRESHOLD_DBFS))) throw new SilentShotError(def.id);
    const wav = encodeWav(decoded.pcm, decoded.sampleRateHz);
    const audioPath = def.outputPath.replace(/\.webm$/, '.wav');
    writeFileSync(join(ROOT, audioPath), wav);
    record.audioPath = audioPath;
    record.audioStartMs = audioStartMs;
    const onset = findOnsetMs(decoded.pcm, decoded.sampleRateHz || CAPTURE_SAMPLE_RATE_HZ, SILENCE_THRESHOLD_DBFS);
    if (onset !== null && audioStartMs !== undefined && presses.length > 0) {
      const o = checkAudioVideoOffset(presses[0], audioStartMs + onset);
      record.audioOffsetMs = Math.round(o.offsetMs);
      if (!o.ok) console.warn(`  warning: ${def.id} audio onset is ${record.audioOffsetMs} ms from the first key press`);
    }
  }
  return record;
}

/** Clip length in ms from ffprobe, or null when ffprobe is unavailable. */
function probeDurationMs(file: string): number | null {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const sec = Number.parseFloat(r.stdout ?? '');
  return r.status === 0 && Number.isFinite(sec) && sec > 0 ? Math.round(sec * 1000) : null;
}

function readManifest(): ShotEntry[] {
  if (!existsSync(MANIFEST_PATH)) return [];
  try {
    return JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as ShotEntry[];
  } catch {
    return [];
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const onlyIdx = args.indexOf('--only');
  const only = onlyIdx >= 0 ? new Set((args[onlyIdx + 1] ?? '').split(',')) : null;
  const defs = SHOT_DEFINITIONS.filter((d) => !only || only.has(d.id));

  const problems = [...validateShotDefinitions(SHOT_DEFINITIONS)];
  const ctx = loadLabelContext();
  for (const p of findMissingLabels(SHOT_DEFINITIONS, ctx)) {
    problems.push(`${p.shotId} action ${p.actionIndex}: ${p.reason}`);
  }
  if (problems.length) {
    console.error('Shot definitions are invalid:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  const tourPanels = new Map(
    defs.filter((d) => d.kind === 'kiro-tour').map((d) => [d.id, buildPanels(d.panels ?? [])] as const),
  );
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
    console.error('dist/ not found. Run `npm run build` first.');
    process.exit(1);
  }

  const { chromium } = await import('playwright');
  const preview = await startPreview();
  const browser = await chromium.launch({
    args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const done: ShotEntry[] = [];
  try {
    for (const def of defs) {
      console.log(`Recording ${def.id} ...`);
      const rec = await recordShot(browser, def, preview.url, ctx, tourPanels.get(def.id));
      done.push(rec);
      console.log(`  ${rec.path} (${rec.durationMs} ms, ${rec.keyPressTimestampsMs?.length ?? 0} key presses)`);
    }
  } finally {
    await browser.close();
    await preview.close();
  }

  const manual = MANUAL_SHOTS.map((m) => ({ ...m, status: resolveManualShotStatus(m, (p) => existsSync(join(ROOT, p))) }));
  for (const m of manual) {
    if (m.status === 'missing') console.log(`Manual shot pending: ${m.path}\n  ${m.instructions ?? ''}`);
  }
  const merged = mergeManifest(mergeManifest(readManifest(), manual), done);
  mkdirSync(dirname(MANIFEST_PATH), { recursive: true });
  writeFileSync(MANIFEST_PATH, JSON.stringify(merged, null, 2) + '\n');
  console.log(`Wrote ${MANIFEST_PATH}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
