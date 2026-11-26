// Compact (phone) layout detection (Requirement 19.1, 19.8). Pure apart from matchMedia.

export const COMPACT_MAX_WIDTH = 700;

/** True when the viewport is narrower than COMPACT_MAX_WIDTH. NaN and negative widths give false. */
export function isCompact(widthPx: number): boolean {
  return Number.isFinite(widthPx) && widthPx >= 0 && widthPx < COMPACT_MAX_WIDTH;
}

const QUERY = '(max-width: 699.98px)';

/**
 * Reports the current compact state immediately, then on every change.
 * Returns an unsubscribe function. Without matchMedia it reports `false` once.
 */
export function watchCompact(onChange: (compact: boolean) => void): () => void {
  if (typeof globalThis.matchMedia !== 'function') {
    onChange(false);
    return () => {};
  }
  const mql = globalThis.matchMedia(QUERY);
  onChange(mql.matches);
  const handler = (e: { matches: boolean }) => onChange(e.matches);
  mql.addEventListener('change', handler);
  return () => mql.removeEventListener('change', handler);
}
