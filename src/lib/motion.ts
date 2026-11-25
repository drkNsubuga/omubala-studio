export interface PresentationConfig {
  mode: 'animated' | 'static';
  /** Non-essential animation. */
  animation: boolean;
  glowPulse: boolean;
  feedback: 'glow' | 'colour-change';
}

const QUERY = '(prefers-reduced-motion: reduce)';

export function presentationFor(reducedMotion: boolean): PresentationConfig {
  return reducedMotion
    ? { mode: 'static', animation: false, glowPulse: false, feedback: 'colour-change' }
    : { mode: 'animated', animation: true, glowPulse: true, feedback: 'glow' };
}

/** Reports the current value at load, then on every change. Returns unsubscribe. */
export function watchReducedMotion(onChange: (reduced: boolean) => void): () => void {
  if (typeof matchMedia !== 'function') {
    onChange(false);
    return () => {};
  }
  const mql = matchMedia(QUERY);
  onChange(mql.matches);
  const handler = (e: MediaQueryListEvent) => onChange(e.matches);
  mql.addEventListener('change', handler);
  return () => mql.removeEventListener('change', handler);
}
