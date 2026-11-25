# Kiro hooks, PBT, MCP and powers plan

Hooks live in `.kiro/hooks/*.json` and run real commands in this repo:

1. **`test-on-lib-save`**: on save of `src/lib/**/*.ts`, run the property tests (`npm run test`).
2. **`validate-data-on-save`**: on save of `data/tunings.json` or `data/lessons/*.json`, validate schema, that every entry has `status`, and the xylophone key count (8..49); report TBC items.
3. **`budget-on-package-change`**: on `package.json` change, run build and `check-budget` against the Budget in `.kiro/steering/tech.md`.
4. **`a11y-on-svelte-save`**: on save of any `.svelte` file, check ARIA labels on interactive targets and `prefers-reduced-motion` handling.

Idea not yet implemented: on a new instrument file, remind to add a 2D fallback and a spec task.

## Property-based testing
Implement the properties listed in `.kiro/specs/omuziki-studio/design.md` with fast-check. Keep a log of real bugs found (for example rounding at boundaries, double-matching of lesson events). These become evidence for `docs/kiro-usage.md`. Record only bugs that actually occurred.

## MCP
Consider adding a documentation MCP server for Svelte/three.js docs if one is available in your Kiro setup, so generated code follows current APIs. Only claim MCP use in the write-up if you really used it and can describe what it changed.

## Powers
Check Kiro's powers list in the IDE for web-performance or Svelte-related bundles and use them if they exist. Do not claim any power you did not use.

## Spec vs vibe comparison (gather evidence as you go)
Build one small feature (for example the metronome) with a quick vibe-coding prompt and the lesson scoring with a spec; note time, bugs and rework for each. Judges ask for this comparison. Claim it only if both were actually done.
