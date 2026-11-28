// Script_Hash and the on-disk TTS_Cache (Requirement 3). Hashing and
// `synthesizeScene` are pure apart from the injected cache and providers;
// all fs calls live in `createFsTtsCache`.

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Scene } from './story-schema.js';
import type { TtsProvider, TtsRequest, TtsResult } from './tts-provider.js';

export const TTS_CACHE_DIR = '.demo-cache';
export const DEFAULT_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';
export const DEFAULT_RATE = 1.15;

/** SHA-256 hex over text, provider id, voice id and rate (Req 3.4, 3.7). */
export function computeScriptHash(req: TtsRequest, providerId: string): string {
  // JSON array encoding keeps field boundaries unambiguous.
  return createHash('sha256')
    .update(JSON.stringify([req.text, providerId, req.voiceId, req.rate]), 'utf8')
    .digest('hex');
}

export interface TtsCache {
  get(hash: string): Promise<TtsResult | null>;
  put(hash: string, result: TtsResult): Promise<void>;
}

/** Stores `<dir>/<hash>.json` as `{ bytes: base64, sampleRate }`. */
export function createFsTtsCache(dir: string = TTS_CACHE_DIR): TtsCache {
  const fileFor = (hash: string): string => join(dir, `${hash}.json`);
  return {
    async get(hash) {
      let raw: string;
      try {
        raw = await readFile(fileFor(hash), 'utf8');
      } catch {
        return null;
      }
      try {
        const o = JSON.parse(raw) as { bytes?: unknown; sampleRate?: unknown };
        if (typeof o.bytes !== 'string' || typeof o.sampleRate !== 'number') return null;
        return { bytes: new Uint8Array(Buffer.from(o.bytes, 'base64')), sampleRate: o.sampleRate };
      } catch {
        return null; // corrupt entry counts as a miss
      }
    },
    async put(hash, result) {
      await mkdir(dir, { recursive: true });
      const body = { bytes: Buffer.from(result.bytes).toString('base64'), sampleRate: result.sampleRate };
      await writeFile(fileFor(hash), JSON.stringify(body), 'utf8');
    },
  };
}

export interface SynthesizeOptions {
  voiceId?: string;
  rate?: number;
}

function message(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/**
 * Cache check, one provider call on a miss, fallback on provider error,
 * cache write. Only `scene.voiceover` is sent as text (Req 3.11). The fallback
 * result is cached under the fallback provider's hash.
 */
export async function synthesizeScene(
  scene: Scene,
  provider: TtsProvider,
  fallback: TtsProvider | null,
  cache: TtsCache,
  options: SynthesizeOptions = {},
): Promise<TtsResult> {
  const req: TtsRequest = {
    text: scene.voiceover,
    voiceId: options.voiceId ?? provider.defaultVoiceId ?? DEFAULT_VOICE_ID,
    rate: options.rate ?? DEFAULT_RATE,
  };

  const hash = computeScriptHash(req, provider.id);
  const hit = await cache.get(hash);
  if (hit) return hit;

  let result: TtsResult;
  let storeHash = hash;
  try {
    result = await provider.synthesize(req);
  } catch (e) {
    if (!fallback) {
      throw new Error(`TTS failed for Scene "${scene.id}" (${provider.id}): ${message(e)}`);
    }
    storeHash = computeScriptHash(req, fallback.id);
    const cachedFallback = await cache.get(storeHash);
    if (cachedFallback) return cachedFallback;
    try {
      result = await fallback.synthesize(req);
    } catch (e2) {
      throw new Error(
        `TTS failed for Scene "${scene.id}" (${provider.id}: ${message(e)}; ${fallback.id}: ${message(e2)})`,
      );
    }
  }
  await cache.put(storeHash, result);
  return result;
}
