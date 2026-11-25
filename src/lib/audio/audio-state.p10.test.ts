import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { nextAudioState, type AudioCtxState, type AudioEvent } from './audio-state';

const stateArb = fc.constantFrom<AudioCtxState>('suspended', 'running');
const eventArb = fc.constantFrom<AudioEvent>('gesture', 'suspend');

const run = (start: AudioCtxState, events: AudioEvent[]) =>
  events.reduce<AudioCtxState>(nextAudioState, start);

describe('Feature: omuziki-studio, Property 10: Audio context resumes only on a gesture while suspended', () => {
  /**
   * Contract (reducer): 'suspend' always yields 'suspended'; 'gesture' yields
   * 'running' (resuming a suspended context, keeping a running one running).
   * So the final state is determined by the last event, or the start state
   * when there are no events.
   * **Validates: Requirements 3.5**
   */
  it('final state follows the most recent event', () => {
    fc.assert(
      fc.property(stateArb, fc.array(eventArb, { maxLength: 30 }), (start, events) => {
        const last = events[events.length - 1];
        const expected: AudioCtxState =
          last === undefined ? start : last === 'gesture' ? 'running' : 'suspended';
        expect(run(start, events)).toBe(expected);
      }),
      { numRuns: 100 },
    );
  });

  /** **Validates: Requirements 3.5** */
  it('never reaches running on a suspend event', () => {
    fc.assert(
      fc.property(stateArb, (s) => {
        expect(nextAudioState(s, 'suspend')).toBe('suspended');
      }),
      { numRuns: 100 },
    );
  });

  /** **Validates: Requirements 3.5** */
  it('gesture resumes suspended and leaves running unchanged', () => {
    expect(nextAudioState('suspended', 'gesture')).toBe('running');
    expect(nextAudioState('running', 'gesture')).toBe('running');
  });
});
