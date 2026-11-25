/** AudioContext resume reducer (Requirement 3.5). Pure, no AudioContext needed. */
export type AudioCtxState = 'suspended' | 'running';
export type AudioEvent = 'gesture' | 'suspend';

export function nextAudioState(
  current: AudioCtxState,
  event: AudioEvent,
): AudioCtxState {
  if (event === 'suspend') return 'suspended';
  // gesture: resumes a suspended context, leaves a running one running.
  return 'running';
}
