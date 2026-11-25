# How Kiro was used to build Omuziki Studio

This is a factual record of what happened during the build. Anything not done is marked "not used". There is no git history in the workspace, so no commit-level claims are made.

## Starting point (pre-existing material)

Before the build there were draft concept documents and a Kiro pack folder (`omuziki-studio-kiro-pack`). Their content was merged into the spec, steering and `docs/`, and the originals were then deleted. There was no app code before the build. All code in `src/`, `scripts/` and `data/` was written during it.

## Kiro features and where they live

| Kiro feature | Used? | Path |
|---|---|---|
| Spec (fast-task workflow) | Yes | `.kiro/specs/omuziki-studio/` (requirements, design, tasks) |
| Steering (always included) | Yes | `.kiro/steering/tech.md`, `product.md`, `structure.md`, `culture-and-ethics.md` |
| Hooks | Yes, four | `.kiro/hooks/*.json` |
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

Four hooks were created during this build (all `PostFileSave`). This record does not claim how often they fired.

| Hook file | Matches | Runs |
|---|---|---|
| `test-on-lib-save.json` | `src/lib/**/*.ts` | `npm run test` |
| `validate-data-on-save.json` | `data/tunings.json`, `data/lessons/*.json` | `node scripts/validate-data.mjs` |
| `a11y-on-svelte-save.json` | `*.svelte` | `node scripts/check-a11y.mjs` |
| `budget-on-package-change.json` | `package.json` | `npm run build && npm run check-budget` |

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

`design.md` defines 23 correctness properties. Each has a test file named `*.pNN.test.ts` (23 files under `src/lib` and `scripts`), written with fast-check at `numRuns: 100`. The final suite is 30 files and 60 tests, all passing.

Findings:

- PBT found no code bugs.
- It found one spec mismatch. Design Property 10 said the audio state reaches `running` only on a gesture while suspended, but the reducer is stateless. The test asserts the reducer's documented contract. The design wording (Property 10) was corrected to match: gesture gives running, suspend gives suspended, and the final state follows the last event.
- Test caveat: `check-budget`'s chunk matcher counts `registerSW.js` as a 3D chunk in sub-path builds. The effect is harmless (0.1 KB).

## Spec vs vibe coding

No side-by-side comparison was done, so no claim is made about which was faster or better here.
