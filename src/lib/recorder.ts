// Recorder: MediaRecorder over a MediaStreamAudioDestinationNode fed by the
// engine master gain. Recording stays in memory; no network calls (Req 5.5).

export type ShareAction = 'share' | 'download';

/** Req 5.3/5.4: choose Web Share API when file sharing is supported, else download. */
export function pickShareAction(supportsShareFiles: boolean): ShareAction {
  return supportsShareFiles ? 'share' : 'download';
}

export interface Recorder {
  readonly isRecording: boolean;
  start(): void;
  /** Stops recording and resolves with the in-memory audio Blob. */
  stop(): Promise<Blob>;
  dispose(): void;
}

export function createRecorder(ctx: AudioContext, masterGain: AudioNode): Recorder {
  const destination = ctx.createMediaStreamDestination();
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let connected = false;

  return {
    get isRecording() {
      return recorder !== null && recorder.state === 'recording';
    },
    start() {
      if (recorder && recorder.state === 'recording') return;
      if (!connected) {
        masterGain.connect(destination);
        connected = true;
      }
      chunks = [];
      const r = new MediaRecorder(destination.stream);
      r.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder = r;
      r.start();
    },
    stop() {
      const r = recorder;
      if (!r || r.state === 'inactive') {
        return Promise.reject(new Error('Recorder is not recording'));
      }
      return new Promise<Blob>((resolve) => {
        r.onstop = () => {
          recorder = null;
          resolve(new Blob(chunks, { type: r.mimeType || 'audio/webm' }));
          chunks = [];
        };
        r.stop();
      });
    },
    dispose() {
      if (recorder && recorder.state !== 'inactive') recorder.stop();
      recorder = null;
      if (connected) {
        try {
          masterGain.disconnect(destination);
        } catch {
          /* already disconnected */
        }
        connected = false;
      }
    },
  };
}

function extensionFor(blob: Blob): string {
  if (blob.type.includes('ogg')) return 'ogg';
  if (blob.type.includes('mp4')) return 'm4a';
  return 'webm';
}

/** Req 5.3: share via Web Share API when files are supported. */
export function canShareFiles(blob: Blob, filename: string): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [new File([blob], filename, { type: blob.type })] });
  } catch {
    return false;
  }
}

/** Req 5.4: download via anchor element. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const pad2 = (n: number): string => String(n).padStart(2, '0');
/** Local date and time as YYYYMMDD-HHMMSS, for file names. An invalid date gives the current time. */
export function fileTimestamp(d: Date = new Date()): string {
  const x = Number.isFinite(d.getTime()) ? d : new Date();
  return `${x.getFullYear()}${pad2(x.getMonth() + 1)}${pad2(x.getDate())}-${pad2(x.getHours())}${pad2(x.getMinutes())}${pad2(x.getSeconds())}`;
}
/** `base-YYYYMMDD-HHMMSS.ext` for the blob's type. */
export function stampedFileName(base: string, blob: Blob, d: Date = new Date()): string {
  return `${base}-${fileTimestamp(d)}.${extensionFor(blob)}`;
}
/** Downloads the blob as a time-stamped file. */
export function downloadStamped(blob: Blob, baseName = 'omubala-recording'): void {
  downloadBlob(blob, stampedFileName(baseName, blob));
}
/** Shares or downloads the recording, whichever the device supports. The file name carries the date and time. */
export async function shareOrDownload(
  blob: Blob,
  baseName = 'omubala-recording',
): Promise<ShareAction> {
  const filename = stampedFileName(baseName, blob);
  const action = pickShareAction(canShareFiles(blob, filename));
  if (action === 'share') {
    const file = new File([blob], filename, { type: blob.type });
    await navigator.share({ files: [file], title: 'Omubala Studio recording' });
  } else {
    downloadBlob(blob, filename);
  }
  return action;
}
