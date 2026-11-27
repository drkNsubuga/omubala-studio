# Demo_Pipeline

Strict-TypeScript modules that build the demo video, cutdown, thumbnail, GIFs and screenshots from `docs/demo-story.json`. Run with `tsx`. See `.kiro/specs/demo-video-automation/design.md`.

- Pure logic modules are tested with Vitest + fast-check (`<module>.test.ts`, `<module>.pNN.test.ts`) and need no ffmpeg, Playwright or network access.
- Pipeline packages (`tsx`, `playwright`, `@types/node`) are `devDependencies` only. Nothing here is imported by `src/`.
- Outputs go to `.demo-cache/` and `dist-media/`; Manual_Shots live in `assets-src/manual/`. All three are git-ignored.
