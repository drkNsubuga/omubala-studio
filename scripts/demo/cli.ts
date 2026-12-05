// Demo_Pipeline CLI: `lint | tts | shots | build | check | all` (Requirement 15).
// `runStages` is pure; the stage bodies and `main` do the I/O.
// No analytics, accounts or telemetry: the only network call is the TTS provider's, with the Scene voice-over text.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { reportCosts, type TtsUsageEvent } from './cost-report';
import { lintStoryScript } from './script-linter';
import { SHOT_DEFINITIONS } from './shot-definitions';
import { MANUAL_SHOTS } from './shot-manifest';
import {
  checkAllBeatsPresent,
  checkBeatOrder,
  checkTargetDurationSum,
  checkVerticalEligibleSum,
  findMissingShotRefs,
  loadStoryScript,
  type StoryScript,
} from './story-schema';
import { checkVoiceoverDuration } from './timeline';
import { createFsTtsCache, synthesizeScene, TTS_CACHE_DIR } from './tts-cache';
import { selectFallback, selectProvider, type TtsProvider } from './tts-provider';

export const STAGE_NAMES = ['lint', 'tts', 'shots', 'stills', 'build', 'check'] as const;
export type StageName = (typeof STAGE_NAMES)[number];

/** Shot id the Assembler generates itself; never in the Shot_Manifest. */
export const BUILTIN_SHOT_IDS: ReadonlySet<string> = new Set(['end-card']);

export interface StageRun {
  completed: string[];
  failed?: { name: string; error: string };
}

/** Runs stages in order and stops at the first failure. The runner signals failure by throwing. */
export async function runStages(
  stages: readonly string[],
  runner: (name: string) => Promise<void> | void,
): Promise<StageRun> {
  const completed: string[] = [];
  for (const name of stages) {
    try {
      await runner(name);
    } catch (e) {
      return { completed, failed: { name, error: e instanceof Error ? e.message : String(e) } };
    }
    completed.push(name);
  }
  return { completed };
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STORY_PATH = join(ROOT, 'docs', 'demo-story.json');
const SHOTS_PATH = join(ROOT, 'assets-src', 'shots.json');
const DURATIONS_PATH = join(ROOT, TTS_CACHE_DIR, 'durations.json');

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, 'utf8')) as unknown;
}

async function loadStory(): Promise<StoryScript> {
  if (!existsSync(STORY_PATH)) throw new Error(`docs/demo-story.json not found`);
  return loadStoryScript(await readJson(STORY_PATH));
}

// ---- lint ----

async function manifestShotIds(): Promise<Set<string>> {
  // Shot_Manifest entries, plus the definitions that will produce them, so lint works before `shots` has run.
  const ids = new Set<string>([...SHOT_DEFINITIONS.map((d) => d.id), ...MANUAL_SHOTS.map((m) => m.id)]);
  if (existsSync(SHOTS_PATH)) {
    const raw = await readJson(SHOTS_PATH);
    if (Array.isArray(raw)) {
      for (const e of raw) {
        if (typeof e === 'object' && e !== null && typeof (e as { id?: unknown }).id === 'string') {
          ids.add((e as { id: string }).id);
        }
      }
    }
  }
  return ids;
}

export async function lintStage(): Promise<void> {
  const script = await loadStory();
  const errors: string[] = [];

  const order = checkBeatOrder(script.scenes);
  if (!order.ok) errors.push(order.reason);
  const beats = checkAllBeatsPresent(script.scenes);
  if (!beats.ok) errors.push(`missing Story_Beats: ${beats.missing.join(', ')}`);
  const total = checkTargetDurationSum(script.scenes);
  if (!total.ok) errors.push(`target durations sum to ${total.totalMs} ms (limit 175000 ms)`);
  const vertical = checkVerticalEligibleSum(script.scenes);
  if (!vertical.ok) errors.push(`vertical-eligible Scenes total ${vertical.totalMs} ms (required 30000 to 45000 ms)`);

  for (const v of lintStoryScript(script)) {
    errors.push(`Scene "${v.sceneId}": ${v.rule}${v.detail ? ` ("${v.detail}")` : ''}`);
  }

  const ids = await manifestShotIds();
  for (const id of BUILTIN_SHOT_IDS) ids.add(id);
  for (const m of findMissingShotRefs(script.scenes, ids)) {
    errors.push(`Scene "${m.sceneId}": Shot "${m.shotRef}" is not in the Shot_Manifest`);
  }

  if (errors.length > 0) throw new Error(`lint found ${errors.length} problem(s):\n  - ${errors.join('\n  - ')}`);
  console.log(`lint: ${script.scenes.length} Scenes OK`);
}

// ---- tts ----

/** Duration in ms of a 16-bit PCM WAV; NaN when the header cannot be read. */
export function wavBytesDurationMs(wav: Uint8Array): number {
  if (wav.length < 12 || String.fromCharCode(...wav.subarray(0, 4)) !== 'RIFF') return Number.NaN;
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  let channels = 1;
  let rate = 0;
  let bits = 16;
  let pos = 12;
  while (pos + 8 <= wav.length) {
    const tag = String.fromCharCode(...wav.subarray(pos, pos + 4));
    const size = v.getUint32(pos + 4, true);
    if (tag === 'fmt ') {
      channels = v.getUint16(pos + 10, true);
      rate = v.getUint32(pos + 12, true);
      bits = v.getUint16(pos + 22, true);
    } else if (tag === 'data') {
      const dataBytes = Math.min(size, wav.length - pos - 8);
      const frames = dataBytes / (channels * (bits / 8));
      return rate > 0 ? (frames / rate) * 1000 : Number.NaN;
    }
    pos += 8 + size + (size % 2);
  }
  return Number.NaN;
}

function recording(provider: TtsProvider, events: TtsUsageEvent[]): TtsProvider {
  // Only provider calls (cache misses) reach this wrapper.
  return {
    id: provider.id,
    defaultVoiceId: provider.defaultVoiceId,
    async synthesize(req) {
      const result = await provider.synthesize(req);
      events.push({ provider: provider.id, characters: req.text.length, freeTier: true });
      return result;
    },
  };
}

export async function ttsStage(events: TtsUsageEvent[]): Promise<void> {
  const script = await loadStory();
  const primary = recording(selectProvider(process.env), events);
  const fb = selectFallback(process.env);
  const fallback = fb ? recording(fb, events) : null;
  const cache = createFsTtsCache(join(ROOT, TTS_CACHE_DIR));

  const durations: Record<string, number> = {};
  for (const scene of script.scenes) {
    if (scene.voiceover.trim() === '') continue;
    const result = await synthesizeScene(scene, primary, fallback, cache);
    const ms = wavBytesDurationMs(result.bytes);
    const check = checkVoiceoverDuration(scene.id, ms);
    if (!check.ok) throw new Error(`Invalid voice-over duration for Scene "${check.sceneId}": ${String(ms)}`);
    durations[scene.id] = ms;
  }
  await mkdir(dirname(DURATIONS_PATH), { recursive: true });
  await writeFile(DURATIONS_PATH, `${JSON.stringify(durations, null, 2)}\n`, 'utf8');
  const sent = events.reduce((a, e) => a + e.characters, 0);
  console.log(`tts: ${Object.keys(durations).length} voice-overs ready (${sent} characters sent to a provider)`);
}

// ---- child-process stages ----

function spawnScript(script: string, args: readonly string[] = []): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('npx', ['tsx', script, ...args], {
      cwd: ROOT,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    child.on('error', (e) => reject(new Error(`could not start ${script}: ${e.message}`)));
    child.on('close', (code) =>
      code === 0 ? resolvePromise() : reject(new Error(`${script} exited with code ${String(code)}`)),
    );
  });
}

export interface CliOptions {
  release: boolean;
}

export function stageRunner(events: TtsUsageEvent[], opts: CliOptions): (name: string) => Promise<void> {
  return async (name) => {
    switch (name) {
      case 'lint':
        return lintStage();
      case 'tts':
        return ttsStage(events);
      case 'shots':
        return spawnScript('scripts/demo/shot-runner.ts');
      case 'stills':
        return spawnScript('scripts/demo/manual-stills.ts');
      case 'build':
        return spawnScript('scripts/demo/assembler.ts', opts.release ? ['--release'] : []);
      case 'check':
        return spawnScript('scripts/demo/media-checker.ts');
      default:
        throw new Error(`unknown stage "${name}"`);
    }
  };
}

export function parseArgs(argv: readonly string[]): { command: string; release: boolean } {
  const release = argv.includes('--release');
  const command = argv.find((a) => !a.startsWith('--')) ?? '';
  return { command, release };
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<number> {
  const { command, release } = parseArgs(argv);
  const isAll = command === 'all';
  if (!isAll && !(STAGE_NAMES as readonly string[]).includes(command)) {
    console.error(`Usage: cli.ts <${[...STAGE_NAMES, 'all'].join('|')}> [--release]`);
    return 1;
  }
  const events: TtsUsageEvent[] = [];
  const stages = isAll ? STAGE_NAMES : [command];
  const run = await runStages(stages, stageRunner(events, { release }));

  if (run.failed) {
    console.error(`Stage "${run.failed.name}" failed: ${run.failed.error}`);
    if (run.completed.length > 0) console.error(`Completed before failure: ${run.completed.join(', ')}`);
  }
  if (isAll || command === 'tts') {
    if (run.failed) console.log('Partial cost report (stages up to the failure):');
    reportCosts(events);
  }
  return run.failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().then(
    (code) => process.exit(code),
    (e: unknown) => {
      console.error(e instanceof Error ? e.message : String(e));
      process.exit(1);
    },
  );
}
