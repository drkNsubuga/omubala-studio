/**
 * Audio_Capture for Automated_Shots (Requirements 7.2 to 7.7).
 *
 * The capture hook is injected by the Playwright driver via page.addInitScript.
 * Nothing here ships in the production bundle and nothing is added to src/.
 */

export const CAPTURE_SAMPLE_RATE_HZ = 48000;
export const MAX_AV_OFFSET_MS = 50;
export const SILENCE_THRESHOLD_DBFS = -60;
/** Name of the test-only global that exists only inside the Playwright page. */
export const CAPTURE_GLOBAL = '__demoAudioCapture';

export interface CaptureHook {
  start(): void;
  stop(): Promise<{ pcm: Float32Array[]; sampleRateHz: number }>;
}

/**
 * Returns the init-script source for page.addInitScript (runs before page load).
 * It wraps window.AudioContext so each context gets a MediaStreamDestination,
 * patches AudioNode.prototype.connect so connections to ctx.destination are also
 * connected to that capture destination, and exposes start()/stop() on a
 * page-only global. stop() resolves to { mimeType, base64 } of the recorded
 * audio (decode and re-encode with encodeWav on the Node side).
 */
export function installCaptureHook(): string {
  return `(() => {
  if (window.${CAPTURE_GLOBAL}) return;
  const Native = window.AudioContext || window.webkitAudioContext;
  if (!Native) return;
  const captures = new Map();
  const state = { recorders: [], chunks: [], recording: false };

  function attach(ctx) {
    if (captures.has(ctx)) return captures.get(ctx);
    const dest = ctx.createMediaStreamDestination();
    captures.set(ctx, dest);
    if (state.recording) startRecorder(dest);
    return dest;
  }

  function startRecorder(dest) {
    const rec = new MediaRecorder(dest.stream);
    rec.ondataavailable = (e) => { if (e.data && e.data.size) state.chunks.push(e.data); };
    rec.start();
    state.recorders.push(rec);
  }

  const origConnect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target) {
    const result = origConnect.apply(this, arguments);
    try {
      if (target && target.context && target === target.context.destination && captures.has(target.context)) {
        origConnect.call(this, captures.get(target.context));
      }
    } catch (_) { /* capture must never break app audio */ }
    return result;
  };

  function Wrapped(...args) {
    const ctx = new Native(...args);
    attach(ctx);
    return ctx;
  }
  Wrapped.prototype = Native.prototype;
  Object.setPrototypeOf(Wrapped, Native);
  window.AudioContext = Wrapped;
  if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;

  window.${CAPTURE_GLOBAL} = {
    start() {
      state.chunks = [];
      state.recording = true;
      for (const dest of captures.values()) startRecorder(dest);
    },
    async stop() {
      state.recording = false;
      const recs = state.recorders.splice(0);
      await Promise.all(recs.map((r) => new Promise((res) => {
        r.onstop = () => res(undefined);
        if (r.state !== 'inactive') r.stop(); else res(undefined);
      })));
      const mimeType = recs.length && recs[0].mimeType ? recs[0].mimeType : 'audio/webm';
      const blob = new Blob(state.chunks, { type: mimeType });
      state.chunks = [];
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      }
      return { mimeType, base64: btoa(bin) };
    },
  };
})();`;
}

function resampleLinear(input: Float32Array, fromHz: number, toHz: number): Float32Array {
  if (fromHz === toHz || input.length === 0) return input;
  const outLen = Math.max(1, Math.round((input.length * toHz) / fromHz));
  const out = new Float32Array(outLen);
  const ratio = fromHz / toHz;
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.min(input.length - 1, Math.floor(pos));
    const i1 = Math.min(input.length - 1, i0 + 1);
    const frac = pos - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

/** Encodes PCM channels as a 16-bit little-endian WAV. Output is always 48000 Hz. */
export function encodeWav(pcm: Float32Array[], sampleRateHz: number): Uint8Array {
  const channels = Math.max(1, pcm.length);
  const resampled = (pcm.length ? pcm : [new Float32Array(0)]).map((c) =>
    resampleLinear(c, sampleRateHz, CAPTURE_SAMPLE_RATE_HZ),
  );
  const frames = resampled.reduce((m, c) => Math.max(m, c.length), 0);
  const dataBytes = frames * channels * 2;
  const out = new Uint8Array(44 + dataBytes);
  const view = new DataView(out.buffer);
  const writeStr = (off: number, s: string): void => {
    for (let i = 0; i < s.length; i++) out[off + i] = s.charCodeAt(i);
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, CAPTURE_SAMPLE_RATE_HZ, true);
  view.setUint32(28, CAPTURE_SAMPLE_RATE_HZ * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);
  let off = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const raw = resampled[c][i] ?? 0;
      const s = Math.max(-1, Math.min(1, Number.isFinite(raw) ? raw : 0));
      view.setInt16(off, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
      off += 2;
    }
  }
  return out;
}

/** True when every sample's amplitude is at or below thresholdDbfs. */
export function detectSilence(pcm: Float32Array, thresholdDbfs: number): boolean {
  const limit = Math.pow(10, thresholdDbfs / 20);
  for (let i = 0; i < pcm.length; i++) {
    if (Math.abs(pcm[i]) > limit) return false;
  }
  return true;
}

/** ok when |detectedOnsetMs - keyPressMs| <= maxOffsetMs; always reports the measured offset. */
export function checkAudioVideoOffset(
  keyPressMs: number,
  detectedOnsetMs: number,
  maxOffsetMs: number = MAX_AV_OFFSET_MS,
): { ok: boolean; offsetMs: number } {
  const offsetMs = Math.abs(detectedOnsetMs - keyPressMs);
  return { ok: offsetMs <= maxOffsetMs, offsetMs };
}
