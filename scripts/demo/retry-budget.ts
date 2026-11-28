// Generic bounded re-encode-until-under-budget loop (Requirements 8.7, 8.8, 10.7, 12.3, 12.4, 13.4, 13.5).
// Pure: no I/O. The caller performs the real re-encode and reports the resulting size via estimateBytes.

export interface RetryStep {
  /** Size in bytes after applying this step for the given attempt (1-based within the step). */
  estimateBytes: (attempt: number) => number;
}

export type RetryResult = { ok: true; bytes: number } | { ok: false; bytes: number };

/**
 * Applies steps in order, each up to `maxAttemptsPerStep` attempts, stopping as soon as an
 * attempt is at or under budget. If the initial size is already within budget, returns it
 * without invoking any step. Otherwise returns `ok: false` with the smallest size seen
 * (including the initial size).
 */
export function retryUntilUnderBudget(
  initialBytes: number,
  budgetBytes: number,
  steps: readonly RetryStep[],
  maxAttemptsPerStep: number,
): RetryResult {
  if (initialBytes <= budgetBytes) return { ok: true, bytes: initialBytes };

  let smallest = initialBytes;
  const attempts = Math.max(0, Math.floor(maxAttemptsPerStep));
  for (const step of steps) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const bytes = step.estimateBytes(attempt);
      if (bytes < smallest) smallest = bytes;
      if (bytes <= budgetBytes) return { ok: true, bytes };
    }
  }
  return { ok: false, bytes: smallest };
}
