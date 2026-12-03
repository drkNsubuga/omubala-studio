# Contributing to Omubala Studio

Thanks for helping. Two kinds of contribution matter most: code fixes, and **corrections from people who know these instruments**.

## Cultural corrections come first
Every instrument name, tuning, rhythm, lesson, costume shape and Luganda label in this project is marked **TBC** (to be confirmed). If you are a Ugandan musician, dancer, teacher or cultural institution and something is wrong, open an issue with the "Cultural review" template. You will be credited only with your consent.

Rules for any change that touches cultural content:
- Do not add facts about tunings, rhythms, repertoire, fingerings, history or naming unless a Ugandan musician or institution has confirmed them. Keep `"status": "TBC"` and a `// TODO(cultural-review)` comment until then.
- No copyrighted recordings or lyrics. Sounds are synthesised in the browser.
- Spooky styling stays atmospheric (light and colour). No horror depictions of instruments or cultural symbols.
- No analytics, accounts or network calls that send user data.

## Set up
Node.js 20 or newer.
```bash
npm install
npm run dev        # http://localhost:5173
```

## Before you open a pull request
```bash
npm run test           # Vitest and fast-check
npm run build
npm run check-budget   # fails if a bundle or the precache is over budget
node scripts/validate-data.mjs
node scripts/check-a11y.mjs
```
- Logic goes in `src/lib` as small pure modules. Svelte components stay thin.
- Put tests next to the module (`<module>.test.ts`, property tests `<module>.pNN.test.ts`).
- Performance limits, the 16-voice cap and the timing windows live in `.kiro/steering/tech.md`. Do not copy the values elsewhere.
- Tests use a fake audio context. If you change sound, stage or touch behaviour, try it on a real phone and say so in the pull request.

## Pull requests
Keep one change per pull request, describe what you checked, and link the issue. Smaller is easier to review.
