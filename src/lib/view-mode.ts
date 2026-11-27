// Device tier detection and view mode selection.
// Tier rules come from .kiro/steering/tech.md ("Device Quality Tiers").

export type Tier = 'low' | 'mid' | 'high';
export type ViewMode = 'stage3d' | 'fallback';

export interface DeviceInfo {
  cores: number;
  hasWebGL2: boolean;
  deviceMemoryGb?: number;
}

/** low: <= 4 cores, or no WebGL2, or known memory < 4 GB. high: >= 8 cores, WebGL2, memory unknown or >= 4 GB. */
export function classifyTier(info: DeviceInfo): Tier {
  const { cores, hasWebGL2, deviceMemoryGb } = info;
  if (cores <= 4 || !hasWebGL2 || (deviceMemoryGb !== undefined && deviceMemoryGb < 4)) {
    return 'low';
  }
  if (cores >= 8) return 'high';
  return 'mid';
}

/** Requirements 1.5, 1.6: fallback whenever tier is low or WebGL is unavailable. */
export function chooseViewMode(tier: Tier, webglAvailable: boolean): ViewMode {
  return tier === 'low' || !webglAvailable ? 'fallback' : 'stage3d';
}

/** Stage events that can end a 3D session (Requirement 14.9). */
export type StageEvent = 'create-failed' | 'context-lost' | 'context-restored' | 'too-slow';

/**
 * Stage3D fallback decision. A failed creation or an unrecovered context loss
 * switches to the Fallback_View for the rest of the session; a restore changes nothing.
 */
export function nextViewMode(current: ViewMode, event: StageEvent): ViewMode {
  if (current === 'fallback') return 'fallback';
  return event === 'context-restored' ? current : 'fallback';
}

/** A phone: touch is the main input and the short side of the screen is under 700 CSS px. */
export function isPhoneLike(i: { coarsePointer: boolean; shortSidePx: number }): boolean {
  return i.coarsePointer && Number.isFinite(i.shortSidePx) && i.shortSidePx > 0 && i.shortSidePx < 700;
}
/** Reads the pointer type and screen size. Missing APIs count as not a phone. */
export function detectPhone(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const s = window.screen;
    const short = s ? Math.min(s.width, s.height) : Math.min(window.innerWidth, window.innerHeight);
    return isPhoneLike({ coarsePointer: coarse, shortSidePx: short });
  } catch {
    return false;
  }
}
/** Probes for a WebGL2 context. Returns false outside a browser or on any failure. */
export function probeWebGL2(): boolean {
  try {
    if (typeof document === 'undefined') return false;
    const canvas = document.createElement('canvas');
    return canvas.getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/** Reads device capabilities from the browser. Missing APIs yield conservative values. */
export function detectDeviceInfo(): DeviceInfo {
  const nav: (Navigator & { deviceMemory?: number }) | undefined =
    typeof navigator === 'undefined' ? undefined : navigator;
  const cores = nav?.hardwareConcurrency;
  const memory = nav?.deviceMemory;
  return {
    cores: typeof cores === 'number' && cores > 0 ? cores : 1,
    hasWebGL2: probeWebGL2(),
    deviceMemoryGb: typeof memory === 'number' ? memory : undefined,
  };
}

/** Convenience: detect the device and choose the view mode. */
export function detectViewMode(): ViewMode {
  const info = detectDeviceInfo();
  return chooseViewMode(classifyTier(info), info.hasWebGL2);
}
