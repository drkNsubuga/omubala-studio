// TTS_Provider interface, one free-tier cloud provider (ElevenLabs via fetch),
// the Piper_Fallback (local binary) and `selectProvider` (Requirement 3).
//
// Environment variables (read only from `env`, never logged or written):
//   DEMO_TTS_PROVIDER   'edge' (default, free, no key) | 'elevenlabs' | 'piper'
//   DEMO_VOICE_ID       overrides the provider's default voice (Edge: e.g. en-GB-RyanNeural)
//   DEMO_TTS_FALLBACK   'piper' enables the Piper_Fallback after a cloud failure
//   ELEVENLABS_API_KEY  credential for the ElevenLabs free tier
//   PIPER_BIN           Piper executable (default 'piper')
//   PIPER_MODEL         path to the Piper .onnx voice model (required for Piper)
//
// Constructing a provider performs no network or process calls, so
// `selectProvider` is testable offline.

import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface TtsRequest {
  text: string;
  voiceId: string;
  rate: number;
}

/** `bytes` is a complete WAV file (16-bit PCM mono) for every provider. */
export interface TtsResult {
  bytes: Uint8Array;
  sampleRate: number;
}

export interface TtsProvider {
  id: string;
  /** Voice used when the caller gives none; part of the cache hash via TtsRequest.voiceId. */
  defaultVoiceId?: string;
  synthesize(req: TtsRequest): Promise<TtsResult>;
}

export type Env = Record<string, string | undefined>;

export const ELEVENLABS_PROVIDER_ID = 'elevenlabs';
export const PIPER_PROVIDER_ID = 'piper';
export const EDGE_PROVIDER_ID = 'edge';
export const DEFAULT_PROVIDER_ID = EDGE_PROVIDER_ID;
export const EDGE_DEFAULT_VOICE_ID = 'en-GB-RyanNeural';
export const ELEVENLABS_DEFAULT_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';
const ELEVENLABS_SAMPLE_RATE = 24000;
const EDGE_SAMPLE_RATE = 24000;

/** Wraps 16-bit little-endian mono PCM in a 44-byte WAV header. */
export function pcm16ToWav(pcm: Uint8Array, sampleRate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  const v = new DataView(out.buffer);
  const tag = (o: number, s: string): void => {
    for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i);
  };
  tag(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  tag(36, 'data');
  v.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

/** Reads the sample rate from a WAV header; throws if it is not a WAV. */
export function wavSampleRate(wav: Uint8Array): number {
  if (wav.length < 28 || String.fromCharCode(...wav.subarray(0, 4)) !== 'RIFF') {
    throw new Error('not a WAV file');
  }
  return new DataView(wav.buffer, wav.byteOffset, wav.byteLength).getUint32(24, true);
}

export interface ElevenLabsOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
}

/** Cloud provider on the ElevenLabs free tier. Sends only `req.text` (Req 3.11). */
export function createElevenLabsProvider(opts: ElevenLabsOptions): TtsProvider {
  const doFetch = opts.fetchImpl ?? fetch;
  return {
    id: ELEVENLABS_PROVIDER_ID,
    async synthesize(req) {
      const url =
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(req.voiceId)}` +
        `?output_format=pcm_${ELEVENLABS_SAMPLE_RATE}`;
      const res = await doFetch(url, {
        method: 'POST',
        headers: { 'xi-api-key': opts.apiKey, 'content-type': 'application/json' },
        body: JSON.stringify({
          text: req.text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { speed: req.rate },
        }),
      });
      if (!res.ok) {
        // Body only; the key is never part of the message.
        const body = (await res.text().catch(() => '')).slice(0, 300);
        throw new Error(`ElevenLabs HTTP ${res.status}${body ? `: ${body}` : ''}`);
      }
      const pcm = new Uint8Array(await res.arrayBuffer());
      return { bytes: pcm16ToWav(pcm, ELEVENLABS_SAMPLE_RATE), sampleRate: ELEVENLABS_SAMPLE_RATE };
    },
  };
}

export interface PiperOptions {
  bin: string;
  model: string;
}

/** Piper_Fallback: spawns a local Piper binary. `rate` maps to --length_scale (1/rate). */
export function createPiperProvider(opts: PiperOptions): TtsProvider {
  return {
    id: PIPER_PROVIDER_ID,
    async synthesize(req) {
      const dir = await mkdtemp(join(tmpdir(), 'piper-'));
      const outFile = join(dir, 'out.wav');
      try {
        const args = ['--model', opts.model, '--output_file', outFile];
        if (req.rate > 0 && req.rate !== 1) args.push('--length_scale', String(1 / req.rate));
        await new Promise<void>((resolve, reject) => {
          const child = spawn(opts.bin, args, { stdio: ['pipe', 'ignore', 'pipe'] });
          let stderr = '';
          child.stderr.on('data', (d: Buffer) => {
            stderr += d.toString();
          });
          child.on('error', (e) => reject(new Error(`Piper failed to start (${opts.bin}): ${e.message}`)));
          child.on('close', (code) =>
            code === 0 ? resolve() : reject(new Error(`Piper exited ${code}: ${stderr.slice(0, 300)}`)),
          );
          child.stdin.end(req.text, 'utf8');
        });
        const bytes = new Uint8Array(await readFile(outFile));
        return { bytes, sampleRate: wavSampleRate(bytes) };
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
}

export interface EdgeOptions {
  voiceId?: string;
  /** Overridable for tests; defaults to the local ffmpeg on PATH. */
  convert?: (audio: Uint8Array) => Promise<Uint8Array>;
}

/** Trims leading/trailing silence and shortens internal pauses longer than 0.35 s. */
const SILENCE_FILTER =
  'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-45dB,' +
  'areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse';

/** Decodes MP3 to raw 24 kHz 16-bit mono PCM with ffmpeg (Edge offers no RIFF/PCM output). */
function ffmpegMp3ToPcm(audio: Uint8Array): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-af', SILENCE_FILTER, '-ac', '1', '-ar', String(EDGE_SAMPLE_RATE), '-f', 's16le', 'pipe:1'],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    const out: Buffer[] = [];
    let stderr = '';
    child.stdout.on('data', (d: Buffer) => out.push(d));
    child.stderr.on('data', (d: Buffer) => {
      stderr += d.toString();
    });
    child.on('error', (e) => reject(new Error(`ffmpeg failed to start (needed to convert Edge audio): ${e.message}`)));
    child.on('close', (code) =>
      code === 0 ? resolve(new Uint8Array(Buffer.concat(out))) : reject(new Error(`ffmpeg exited ${code}: ${stderr.slice(0, 300)}`)),
    );
    child.stdin.on('error', () => undefined);
    child.stdin.end(audio);
  });
}

/** Free, keyless provider using Microsoft Edge read-aloud voices (msedge-tts). Sends only `req.text`. */
export function createEdgeProvider(opts: EdgeOptions = {}): TtsProvider {
  const defaultVoiceId = opts.voiceId || EDGE_DEFAULT_VOICE_ID;
  const convert = opts.convert ?? ffmpegMp3ToPcm;
  return {
    id: EDGE_PROVIDER_ID,
    defaultVoiceId,
    async synthesize(req) {
      // Lazy import keeps selectProvider free of module side effects and offline-testable.
      const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
      const tts = new MsEdgeTTS();
      try {
        const voice = req.voiceId || defaultVoiceId;
        const locale = /^([a-z]{2,3}-[A-Za-z0-9]+)-/.exec(voice)?.[1];
        await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, locale ? { voiceLocale: locale } : undefined);
        const { audioStream } = tts.toStream(req.text, { rate: req.rate > 0 ? req.rate : 1 });
        const chunks: Buffer[] = [];
        for await (const c of audioStream) chunks.push(Buffer.from(c as Buffer));
        const mp3 = new Uint8Array(Buffer.concat(chunks));
        if (mp3.length === 0) throw new Error('Edge TTS returned no audio');
        const pcm = await convert(mp3);
        return { bytes: pcm16ToWav(pcm, EDGE_SAMPLE_RATE), sampleRate: EDGE_SAMPLE_RATE };
      } finally {
        tts.close();
      }
    },
  };
}

/** Default voice for a provider id, honouring DEMO_VOICE_ID. Used by the cache key. */
export function defaultVoiceIdFor(providerId: string, env: Env): string {
  if (env.DEMO_VOICE_ID) return env.DEMO_VOICE_ID;
  return providerId === EDGE_PROVIDER_ID ? EDGE_DEFAULT_VOICE_ID : ELEVENLABS_DEFAULT_VOICE_ID;
}

function buildProvider(id: string, env: Env): TtsProvider {
  switch (id) {
    case EDGE_PROVIDER_ID:
      return createEdgeProvider({ voiceId: env.DEMO_VOICE_ID });
    case ELEVENLABS_PROVIDER_ID: {
      const apiKey = env.ELEVENLABS_API_KEY ?? env.ELEVEN_LABS_API_KEY;
      if (!apiKey) throw new Error('ELEVENLABS_API_KEY is not set (required for DEMO_TTS_PROVIDER=elevenlabs)');
      return { ...createElevenLabsProvider({ apiKey }), defaultVoiceId: defaultVoiceIdFor(id, env) };
    }
    case PIPER_PROVIDER_ID: {
      const model = env.PIPER_MODEL;
      if (!model) throw new Error('PIPER_MODEL is not set (path to a Piper .onnx voice)');
      return createPiperProvider({ bin: env.PIPER_BIN || 'piper', model });
    }
    default:
      throw new Error(`Unknown DEMO_TTS_PROVIDER "${id}" (expected "edge", "elevenlabs" or "piper")`);
  }
}

/** Selects the primary provider by DEMO_TTS_PROVIDER (default 'edge'). */
export function selectProvider(env: Env): TtsProvider {
  return buildProvider((env.DEMO_TTS_PROVIDER || DEFAULT_PROVIDER_ID).trim().toLowerCase(), env);
}

/** Returns the Piper_Fallback only when DEMO_TTS_FALLBACK=piper, else null. */
export function selectFallback(env: Env): TtsProvider | null {
  return (env.DEMO_TTS_FALLBACK || '').trim().toLowerCase() === PIPER_PROVIDER_ID
    ? buildProvider(PIPER_PROVIDER_ID, env)
    : null;
}
