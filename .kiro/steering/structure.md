---
inclusion: always
---
# Project structure

Svelte 5 (runes) + TypeScript strict + Vite. Logic lives in `src/lib`; Svelte components stay thin. Tests sit next to the module they exercise (`<module>.test.ts`, property tests `<module>.pNN.test.ts`).

```
src/
  main.ts                  app bootstrap
  App.svelte               shell, Instrument_Picker, nav
  lib/
    instruments.ts         Instrument Catalog (eight instruments, loads data/tunings.json)
    view-mode.ts           Stage vs Fallback_View selection
    device-tier.ts         low/mid/high quality tier detection
    i18n.ts                English/Luganda dictionary (Luganda TBC)
    motion.ts              motion mode
    keymap.ts              keyboard mapping for Fallback_View
    recorder.ts            MediaRecorder wrapper, share/download (no network calls)
    audio/
      voice-pool.ts        AudioContext, master chain, max 16 voices
      synth/
        drum.ts            pitch envelope + noise burst
        xylophone.ts       decaying partials
        pluck.ts           shared by adungu strings and akogo tines
        held-pipe.ts       shared by flute holes and enkwanzi pipes
    lessons/
      lesson-engine.ts     lesson parse, metronome, classifyHit, score summary
  components/              Svelte UI (Instrument_Picker, Stage, Fallback_View, LessonPanel, RecordButton, About)
data/
  tunings.json             Tuning_Data, TBC values flagged for cultural review
  lessons/*.json           15 lessons, a starter and a practice lesson per instrument (TBC)
scripts/
  check-budget.ts          build-time Budget check
public/                    icons, manifest
docs/                      docs, future-work.md
.kiro/                     steering, specs, hooks (COMMITTED)
```

Performance budgets, voice limit, timing windows and device tiers are defined in `tech.md`. Do not duplicate those values elsewhere.
