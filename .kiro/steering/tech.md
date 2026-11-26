# Tech Steering: Omuziki Studio

This file is the single source of truth for performance budgets, timing
tolerances, and device targets referenced by `requirements.md` and
`design.md` as `Budget` and `Reference_Device`. Values are deliberately
conservative for a mid-range Android phone on a hackathon timeline; revisit
after profiling on real hardware.

## Reference_Device

- Mid-range Android phone, 2021–2022 class (e.g. Snapdragon 6-series SoC,
  4 GB RAM), Chrome for Android, 60 Hz display.
- All timing requirements (Requirements 1.1, 1.4, 3.2) are measured on this
  device class, not on desktop.

## Stack

- TypeScript (strict mode)
- Svelte 5 (runes)
- Vite (build + dev server, `vite-plugin-pwa` for service worker/manifest)
- Web Audio API (`AudioContext`, no external audio files for core sounds)
- PWA: installable, offline-first via service worker precache

## Performance Budget

| Metric | Limit | Validates |
|---|---|---|
| Initial 2D shell JS (gzip) | ≤ 150 KB | Requirement 1.1 |
| 3D Stage lazy chunk (gzip) | ≤ 250 KB | Requirement 1.1 |
| Total precached assets (service worker) | ≤ 5 MB | Requirement 6.1, 6.3 |
| 2D shell first paint on Reference_Device | ≤ 2000 ms | Requirement 1.1 |
| Instrument switch (Stage re-render) | ≤ 300 ms | Requirement 1.4 |
| Input-to-sound latency on Reference_Device | ≤ 50 ms | Requirement 3.2 |
| Dancer assets (3 `.glb` files total, raw bytes) | ≤ 3 MB | Requirement 16.5, 17.12 |
| Stage frame time with dancers, median | ≤ 16.7 ms | Requirement 17.11 |
| Stage frame time with dancers, 95th percentile | ≤ 33.3 ms | Requirement 17.11 |

Frame cap: the Stage renders at 60 fps by default and drops to 30 fps in
battery saver, when the average frame time over 60 frames exceeds 24 ms, or
while groove energy is below 0.08. Frame times are measured by hand and
recorded in `docs/performance.md`.

The build script (`scripts/check-budget.ts`) reads bundle sizes from the
Vite build manifest after `vite build` and fails the build (non-zero exit)
with the offending bundle name and measured size if any JS/precache limit
above is exceeded. This satisfies Requirement 6.3.

## Voice Limit

- **Max concurrent voices: 16.**
- When a new voice would exceed 16 active voices, the Sound_Engine's voice
  pool stops the oldest active voice (by start timestamp) with a short
  release fade (≈15 ms linear ramp to 0 gain) before reuse. Satisfies
  Requirement 3.4.

## Timing Tolerance Windows (Learn Mode)

Classification of a hit against its nearest scheduled event, by absolute
time delta `|Δt|` in milliseconds:

| Classification | Condition |
|---|---|
| perfect | `\|Δt\| ≤ 60 ms` |
| good | `60 ms < \|Δt\| ≤ 150 ms` |
| miss | `\|Δt\| > 150 ms` (or no hit before the next event's miss window closes) |

These windows satisfy Requirement 4.4 and are the values the Learn_Mode
classifier (`classifyHit`) and its property-based tests must use as
constants, not re-derive.

## Device Quality Tiers

Used to decide the Fallback_View trigger in Requirement 1.6:

- **low**: ≤ 4 logical CPU cores (`navigator.hardwareConcurrency`) OR no
  WebGL2 context available OR `navigator.deviceMemory` (when present) < 4.
- **mid**: everything not classified low or high.
- **high**: ≥ 8 logical CPU cores and WebGL2 available and (deviceMemory
  unavailable or ≥ 4).

`low` always maps to `Fallback_View`. `mid` and `high` use the 3D Stage.

## Testing

- Unit/property tests: Vitest + fast-check (`npm run test`).
- Property tests tagged `Feature: omuziki-studio, Property N: <title>` per
  design.md, minimum 100 runs each (fast-check default `numRuns: 100`).

## Tuning_Data Validation

- **Xylophone key count: minimum 8, maximum 49.** An entry outside this range is invalid and rejected (Requirement 2.7).

