# How Kiro was used to build Omubala Studio

This is a factual record of what happened during the build. Anything not done is marked "not used". There is no git history in the workspace, so no commit-level claims are made.

## Starting point (pre-existing material)

Before the build there were draft concept documents and a Kiro pack folder (`omuziki-studio-kiro-pack`). Their content was merged into the spec, steering and `docs/`, and the originals were then deleted. There was no app code before the build. All code in `src/`, `scripts/` and `data/` was written during it.

## Kiro features and where they live

| Kiro feature | Used? | Path |
|---|---|---|
| Spec (fast-task workflow) | Yes | `.kiro/specs/omuziki-studio/` (requirements, design, tasks) |
| Steering (always included) | Yes | `.kiro/steering/tech.md`, `product.md`, `structure.md`, `culture-and-ethics.md` |
| Hooks | Yes, six | `.kiro/hooks/*.json` |
| Custom agent | Yes | `.kiro/agents/cultural-data-reviewer.json` |
| MCP: Devpost | Yes | Used from the Kiro session (no project file) |
| MCP: agentmemory | Yes | Used from the Kiro session (no project file) |
| Project MCP config | Not written | `.kiro/settings/mcp.json` (see below) |
| Powers | Not used | None installed |
| Spec sub-agents | Yes | Task execution, see "Execution" |

## Spec-driven workflow

The spec followed Kiro's fast-task workflow: clarify, requirements, design, tasks, review.

- **Clarify.** Devpost MCP tools fetched the hackathon rules, judging criteria and submission requirements. `get_key_dates` gave the deadline, 2026-12-04T22:00:00Z.
- **Requirements analysis.** Kiro's analyze-requirements tool ran twice.
  - Round 1 found that the xylophone had no minimum key count. The user set 8 to 49 keys (Requirement 2.7).
  - Round 2 asked what happens when the xylophone data is rejected. The answer was that the app keeps running with the xylophone disabled. This became Requirement 2.14, and the design changed `loadTargets` from all-or-nothing to returning `{targets, errors}`. Round 2 also asked how reduced motion is enforced, which added Requirements 7.6 and 7.7.
  - The user then added adungu, akogo and enkwanzi from their own notes, making six instruments. Requirements, design and tasks were re-synced.

## Steering

All four files use always-on inclusion. How they constrained the work:

- `tech.md` is the single source of numbers: bundle budgets, 16-voice limit, 60/150 ms timing windows, device tiers and the 8 to 49 xylophone key range. Other files were told not to redefine these. The budget script, voice pool, hit classifier, tier detection and data validation read from or mirror these values.
- `structure.md` fixed the file layout and the test naming (`<module>.test.ts`, `<module>.pNN.test.ts`).
- `product.md` fixed scope (six instruments, no accounts, no backend) and the non-goals.
- `culture-and-ethics.md` required `"status": "TBC"` on cultural values, no invented consultant, honest About screen, respectful styling and no data leaving the device. The `cultural-data-reviewer` agent checks the same rules.

## Hooks

Six hooks are in `.kiro/hooks/`. Four are `PostFileSave` hooks, one is a `PostTaskExec` hook, and one (`devpost-submission-sync.json`) fires on file save, create and delete. This record does not claim how often they fired, except where "Iteration 3" says so.

| Hook file | Matches | Runs |
|---|---|---|
| `test-on-lib-save.json` | `src/lib/**/*.ts` | `npm run test` |
| `validate-data-on-save.json` | `data/tunings.json`, `data/lessons/*.json` | `node scripts/validate-data.mjs` |
| `a11y-on-svelte-save.json` | `*.svelte` | `node scripts/check-a11y.mjs` |
| `budget-on-package-change.json` | `package.json` | `npm run build && npm run check-budget` |
| `update-docs-on-task-done.json` | A completed spec task (`PostTaskExec`) | Agent prompt: check `git diff --stat` and update affected docs only if the change is significant |
| `devpost-submission-sync.json` | File save, create and delete under `src`, `data`, `docs` and `.kiro/specs`, excluding the submission doc itself | Keeps the Devpost submission doc in step with the live form (see "Iteration 3") |

## Custom agent

`.kiro/agents/cultural-data-reviewer.json` is a read-only reviewer (tools: `fs_read`, `grep`). It checks `data/` and `docs/` for missing TBC markers, unverified claims, invented endorsements, future instruments shown as playable, xylophone key range, and any hint of analytics or copyrighted material. It reports and never edits.

## MCP

- **Devpost MCP:** rules, judging criteria, submission requirements and key dates.
- **agentmemory MCP:** recall and save of context across the session.
- **Project-level `.kiro/settings/mcp.json` was not written.** A permission rule blocked writes to `.kiro/settings`. To add it yourself, create that file with a snippet like the one below. The server command and arguments are placeholders; copy them from your user-level MCP config.

```json
{
  "mcpServers": {
    "devpost": { "command": "<same as user config>", "args": [] },
    "agentmemory": { "command": "<same as user config>", "args": [] }
  }
}
```

## Powers

None installed, not used.

## Execution

The orchestrator dispatched tasks to parallel spec-task-execution sub-agents in waves ordered by dependency, up to five at once.

## Property-based testing

After iteration 1, `design.md` defined 23 correctness properties. Each has a test file named `*.pNN.test.ts` (23 files under `src/lib` and `scripts`), written with fast-check at `numRuns: 100`. The iteration 1 suite was 30 files and 60 tests, all passing. Iteration 2 raised this to 35 properties, 48 test files and 115 tests (see "Iteration 2"). Iteration 3 raised it to 48 properties, 69 test files and 207 tests (see "Iteration 3").

Findings:

- PBT found no code bugs.
- It found one spec mismatch. Design Property 10 said the audio state reaches `running` only on a gesture while suspended, but the reducer is stateless. The test asserts the reducer's documented contract. The design wording (Property 10) was corrected to match: gesture gives running, suspend gives suspended, and the final state follows the last event.
- Test caveat: `check-budget`'s chunk matcher counts `registerSW.js` as a 3D chunk in sub-path builds. The effect is harmless (0.1 KB).

## Spec vs vibe coding

No side-by-side comparison was done, so no claim is made about which was faster or better here.

## Iteration 2

### Request

The user asked for five changes:

1. Better drum sounds, using any source.
2. Two-hand keys.
3. Several instruments playing at once.
4. A ghost dancer with background singers that follow the groove.
5. Realistic 3D instruments with the lightest possible rendering.

### Research

Kiro web search found no measured engoma recordings and no free 3D models of Ugandan instruments. The sources used were the Wikipedia pages on Ugandan instruments and on the engalabi, plus the ideal circular membrane mode ratios. Two decisions followed:

- **Modal synthesis, no samples.** Drum sounds are synthesised from membrane modes.
- **Procedural three.js models, no model files.** The 3D instruments are built in code.

### Spec update

The spec was updated through the fast-task workflow:

- **Requirements:** 10 to 14 added. 2.1, 3.3, 7.3 and 7.7 amended.
- **Design:** Properties 24 to 35 added. Properties 8 and 19 amended.
- **Tasks:** 15 to 24 appended, with no optional tasks. In iteration 1, optional tasks in earlier waves had blocked the scheduler.
- The orchestrator also moved two tasks to later waves to avoid file conflicts.

### Execution

- Parallel spec-task-execution sub-agents ran first, grouped by file ownership: drums; catalog and keymap; picker, groove and singers; dancer and stage builders; budget script.
- A second wave covered the scene and engine.
- One agent then did all the `App.svelte` wiring.
- One dispatch was lost when the terminal broke. Commands returned exit -1 with no output. The agents wrote code without running tests. The user restarted the terminal, then the tests were run and passed.

### Results

| Measure | Value |
|---|---|
| Test files | 48 |
| Tests | 115, all passing |
| Properties in `design.md` | 35 |
| `*.pNN.test.ts` files in the repo | 35 |
| Shell JS (gzip) | 35.5 KB |
| 3D chunk (gzip) | 134.6 KB |
| Precache | 679.1 KB |

- PBT in this iteration found no code bugs.
- The three.js Stage has not been run in a browser yet.
- Steering files and the custom agent are unchanged. The hooks folder now holds five hooks, including `update-docs-on-task-done.json`.

## Iteration 3

### Request

The user reviewed a screenshot and reported that the instruments were too small and the dancer looked like a stick figure. They asked for:

- Realistic male and female 3D dancers that actually dance.
- A fun interface with options to turn dancers on or off.
- A hook that keeps the Devpost submission doc in step with the form.

### Research

Research with Kiro web search and the `gh` CLI found Quaternius CC0 packs (Universal Base Characters and Universal Animation Library) mirrored on GitHub. The user chose them: a lead pair of dancers plus an optional group.

### Asset build

`scripts/build-dancers.ts` builds the dancer files with gltf-transform and meshopt.

- The first run produced a 9.5 MB animation file, because the data of dropped clips stayed behind.
- The fix removed the orphaned data. The three files came to about 708 KB.

### Culture decision

The free characters wear only underwear painted into the texture. That conflicts with the no-nudity rule in `culture-and-ethics.md`.

- The user chose code-built garment shapes: kanzu (male) and gomesi (female).
- The garments are recorded in the spec as TBC, pending cultural review.
- Root-motion drift on the walk and jog clips was locked in code.

### Spec update

- **Requirements:** 15 to 18 added, and earlier criteria amended.
- **Design:** Properties 36 to 48 added.
- **Tasks:** 25 to 36, with no optional tasks.
- The spec was amended mid-iteration for the garments.

### Execution

- Parallel spec-task-execution agents ran, grouped by file ownership.
- Three agents timed out after an hour each. The asset build ran on a 21 MB source file. Their partial work was checked by running the tests. The remaining work was re-dispatched in smaller steps with command timeouts.
- One agent failed on a network error and was retried.

### Devpost sync hook

The new hook `.kiro/hooks/devpost-submission-sync.json` fired during the build.

- Triggers: file save, create and delete on `src`, `data`, `docs` and `.kiro/specs`, excluding the submission doc itself.
- Agents fetched the live form (21 fields) through the Devpost MCP.
- Once the MCP call failed ("mcp-remote: fetch failed"). The hook changed nothing, as designed.

### Property-based testing

- One generator issue: float ties in clip intensities. The test was fixed. It was not a code bug.
- No code bugs were found by properties.
- A spec conflict was found and resolved: Property 40 (strict inequality) against the design's row placement.

### Results

| Measure | Value |
|---|---|
| Test files | 69 |
| Tests | 207, all passing |
| Property test files | 48 |
| Shell JS (gzip) | 39.8 KB |
| 3D chunk (gzip) | 218.9 KB |
| Dancer assets | 691.4 KB |
| Precache | 1687.6 KB |

- The Stage with dancers has not been run in a browser yet.
- The hooks folder now holds six hooks.
- Garment shapes, and the names kanzu and gomesi, are TBC pending cultural review.

## Iteration 4 and 5 (arrange, takes, loops)
- **Spec.** Requirements 22 to 25, design sections for Arrange mode and for Takes, transport and loop composer, tasks 37 to 55. Properties 49 to 76 cover layout, arrange, adungu strings, takes, transport, looper, scheduler, replay sink and the Loop_Set store.
- **Decisions the design records.** Replay re-synthesises recorded note events instead of playing the audio blob (so the instruments light up). Share and Download use the captured blob. Click track goes through its own gain node outside the master output, so exports have no click. Tempo and bars lock once layers exist. Space toggles Play and Pause. A Take auto-activates up to three of its instruments and restores the earlier set afterwards.
- **Bugs found while building.** `settle` in `arrange.ts` failed property 50 on edge cases (a push epsilon of 1e-9 was too small, a denormal angle was changed by normalising). A property test returned an expectation object instead of a boolean. A new layer missed the first 100 ms of the next loop pass because the scheduler had already looked ahead; the session now fires the new layer's events in that span directly.
- **Parallel sub-agents.** Several parallel dispatches returned empty without writing files, so later tasks were done in one session, one task at a time.
- **Status.** 105 test files, 308 tests passing. Arrange mode, Takes and loops have not been tried in a browser or on a phone yet.
- **Not used.** No new MCP server or power was added in this iteration.

## State of the project (latest run)
- 115 test files, 351 tests passing. 86 numbered properties: 76 in `*.pNN.test.ts` files (1 to 76) and properties 77 to 86 inside the module tests (dance motion limits, torso steadiness, smoothing, walking, turning, cloth follow-through, cloth sway, shake plan, chorus).
- Bundles: shell 56.9 KB gzip, 3D chunk 229.5 KB, precache 1780.5 KB, dancer assets 691.4 KB. All within budget.
- Not done: a phone test, a named cultural consultant, a custom MCP server (writing `.kiro/settings/mcp.json` was blocked), Powers.
- Parallel sub-agent dispatch often returned empty output, so most of iterations 4 and 5 was done directly in one session.

## Other bugs found by running, not by tests
- `store_invalid_shape`: a component prop named `state` made Svelte read `state(...)` as a store. Renamed to `snap`. Tests with fake DOM did not see it.
- A warning icon with no size filled the screen. Fixed with fixed width and height.
- PowerShell edit pitfalls cost time: `R` is an alias for Invoke-History, and `` inside double-quoted strings was swallowed. Edits now go through a small helper that reports a missing match.

## Bug found: silent shakers
The ensaasi voice file was written and imported, but the engine switch had no `case 'ensaasi'`, so shakers returned no voice. The earlier tests only checked data, not sound creation. A new engine test now plays a shaker target and checks that a noise source starts.

## Dancer motion overlay
Added a pure `dance-motion.ts` (state smoothing, pose, joint limits) with Properties 77 to 79: joint limits hold, torso and head stay steady, and smoothing never jumps. The bone overlay applies rotations in character space (`parent^-1 * R * parent`), which was checked numerically with three.js. It has not been seen on a real device yet.

- Mobile pass added Property 90 (2D fallback decision). Totals: 371 tests in 117 files. The dev machine ran out of memory more than once; tests now run with `--maxWorkers=1`.
- Mobile performance scaling added Properties 88 and 89 (quality profile, pixel budget). Totals: 364 tests in 117 files.
- Endingidi sound third pass added Property 87 (bow plan). Totals now: 353 tests in 115 files, 87 numbered properties.
