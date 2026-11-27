# Submission checklist and key dates

Last re-confirmed with Devpost MCP (`get_key_dates`, `get_submission_requirements`, `get_hackathon_rules`, `get_prizes` for `kiroween`) on 2026-11-25. Current phase reported: `submissions_open`. Re-run `get_key_dates` before the final submit in case the host changes anything.

## Key dates (confirmed by `get_key_dates`)

| Event | UTC (from Devpost) | Pacific | East Africa Time (EAT, UTC+3) |
|---|---|---|---|
| Submissions open | 2026-10-30T16:00:00Z | Oct 30, 9:00 am PT | Oct 30, 7:00 pm |
| **Submission deadline** | **2026-12-04T22:00:00Z** | **Dec 4, 2:00 pm PT** | **Dec 5, 1:00 am** |
| Judging starts | 2026-12-16T21:00:00Z | Dec 16, 1:00 pm PT | Dec 17, 12:00 am |
| Judging ends | 2027-01-29T21:00:00Z | Jan 29, 1:00 pm PT | Jan 30, 12:00 am |
| Winners announced | 2027-02-03T17:00:00Z | Feb 3, 9:00 am PT | Feb 3, 8:00 pm |

- The deadline is confirmed as 2026-12-04T22:00:00Z. The rules state "No extensions will be granted. Late Submissions will not be accepted."
- **Personal target: submit by Dec 3 evening EAT**, with a full day of buffer.
- Kiro credit request deadline (rules): Dec 1, 2026, 12:00 pm PT (= Dec 1, 11:00 pm EAT). Credits must be redeemed by Dec 4 and expire Dec 31, 2026.
- After the deadline the submission is locked. Do not change the repo, video, app or linked materials until winners are announced. The app must stay free and reachable until the judging period ends (Jan 29, 2027).
- Eligibility: adults, teams up to 3. Uganda is in the Devpost country list and is not in the excluded list. Check Kiro's regional model restrictions at kiro.dev, because the rules make that the entrant's responsibility.

## Must-haves

Status: **done** = finished in the repo by the agent. **to do (you)** = needs you, because it needs your accounts, a device, or a permission the agent did not have.

| # | Item | Status | Notes |
|---|---|---|---|
| 1 | Public GitHub repo (GitHub only, not GitLab/Bitbucket) | to do (you) | Create or make public. Repo must hold all source, assets and run instructions (README). |
| 2 | MIT `LICENSE` file, detected by GitHub and visible in the repo About section | to do (you) | `LICENSE` is in the repo. After pushing, open the repo page and confirm "MIT license" shows in About. The in-app About screen also credits the licence. |
| 3 | `/.kiro` committed at repo root and not ignored | to do (you) | Run `git check-ignore -v .kiro/specs .kiro/steering .kiro/hooks` (must print nothing). Do not add `.kiro` to `.gitignore`. Disqualification risk. |
| 4 | `.kiro/settings/mcp.json` | to do (you) | A permission rule blocked the agent from writing it. Add it by hand with the MCP servers you used, then commit it. Leave out any secrets or tokens. |
| 5 | Push to `main` to trigger the Pages deploy, and enable Pages (Settings > Pages > Source: **GitHub Actions**) | to do (you) | Enable Pages first, then push. Check the Actions run is green. |
| 6 | Live URL works, free, no login | to do (you) | Open it on a phone, install the PWA, then test offline in airplane mode. This URL goes in the Devpost "working demo" field. |
| 7 | Demo video under 3 minutes, public on YouTube | to do (you) | Follow `docs/demo-script.md`. Show it running on the phone. Show Kiro use (specs, steering, hooks, PBT). No copyrighted music or third-party trademarks. Set visibility to Public, not Unlisted. |
| 8 | Devpost text description | to do (you) | Source: `docs/devpost-submission.md`. Paste it into the form. English only. |
| 9 | Kiro usage write-up | to do (you) | Source: `docs/kiro-usage.md`. Cover IDE/CLI, custom agents, hooks, specs vs vibe coding, steering, MCP, PBT, powers. Fill the "main technology requirement" field with the same material. |
| 10 | Category: **Resurrection** | to do (you) | Select in the form. |

## Bonus prizes (confirmed by `get_prizes` and `get_submission_requirements`)

The prize pool is $100,000. A project can win one overall or category prize, plus any number of bonus prizes.

| Item | Status | What the rules require |
|---|---|---|
| Bonus Blog Prize (2,000 Kiro credits, top 100 scoring entries) | to do (you) | Draft in `docs/blog-post.md`. Publish it publicly on a third-party platform (for example dev.to, Medium or Hashnode) **during the Submission Period (Oct 30 to Dec 4)**. The post must say it is written as part of the Kiroween 2026 hackathon, and must be about Kiro and the project. Paste the URL into the form. |
| Social Blitz Prize (3-month Kiro Pro+, 5 winners) | to do (you) | Draft in `docs/social-posts.md`. The post must **start with `#KiroweenHackathon26`**, be public, be posted during the Submission Period, and share your favourite thing about Kiro and how it changed your approach. Paste the URL into the form. The rules say original thoughts count and AI-written text is judged down, so put it in your own words. |
| Best Demo ($1,000) | none | No extra steps. All eligible entries are considered. |
| Best Student Project ($1,500 + 1-year Kiro Pro Max) | to do (you), only if every member is a student | Needs LinkedIn, student email, year and degree, and school name for each member. Skip it if it does not apply. |
| Best Startup Project ($10,000) | to do (you), only if it applies | Needs founder confirmation, LinkedIn and startup website. Do not claim this unless it is true. |
| Best Ghost of Kiroween Past ($2,000) | to do (you) | The form asks "Were you registered for Kiroween 2025?". Answer truthfully. Devpost verifies it. |
| Best Kiro Crew App ($1,000) | not planned | Needs a separate Kiro Crew app repo. Out of scope. |

## Quality items before submitting

| Item | Status | Notes |
|---|---|---|
| Measure performance on a real phone | to do (you) | Fill in `docs/performance.md` with real numbers against the budgets in `.kiro/steering/tech.md` (shell first paint, instrument switch, input-to-sound latency). Do not publish estimates as measurements. |
| Cultural review of TBC data | to do (you), still TBC | All tunings, rhythms, lesson content, instrument names and Luganda strings stay marked `TBC` until a Ugandan musician or cultural institution reviews them. Do not claim they are verified. Name a consultant on the About screen only once confirmed. |
| README has run, test and build instructions | to do (you) | Confirm `npm ci`, `npm run dev`, `npm run test`, `npm run build` work from a clean clone. |
| Privacy claim holds | to do (you) | No analytics, no accounts, nothing leaves the device. Check the network tab on the live URL. |

## Final submit

Status: to do (you). Do it through the Devpost web form, or through the Devpost MCP tools (`create_project`, then `submit_project`). The agent must not call `register_for_hackathon` or `submit_project` without your explicit say-so.

Required form fields (from `get_submission_requirements`), so you have answers ready:

- Submitter country of residence (dropdown)
- Age of majority affirmed (checkbox)
- Eligible jurisdiction (checkbox)
- Category: Resurrection
- Public GitHub repo URL
- Working demo URL
- Testing instructions (optional, not needed: no login)
- How the project meets the main technology requirement (name each Kiro feature used and what it did)
- Pre-existing code disclosure (optional, list any starter template)
- Bonus prizes entered, with the matching URLs or details
- Registered for Kiroween 2025? (Yes/No, required)
- Submitter type: Individual, Team or Organization
- Employee of sponsor (AWS)? Must be No
- Skills gained and likelihood of using Kiro again (both required)
- Demo video: YouTube URL (video is required)

Pre-submit pass (from the Devpost "Almost there" list): teammates invited and accepted, repo public with licence in About, `/.kiro` at root and not ignored, Kiro write-up added, every required field filled, video under 3 minutes and public and shows both the app working and the Kiro use.

## Judging (5 criteria, 20% each, 10 points each)

Potential Impact, Technological Implementation (depth and variety of Kiro use), Design, Innovation/Idea, Presentation. Stage One is pass/fail on theme fit and use of Kiro.

Insufficient use of Kiro is grounds for disqualification at the judges' discretion, so the write-up and the `.kiro` folder carry real weight.

## Still open before 2026-12-04 22:00 UTC (as of the latest build)
- [ ] Commit these doc updates, push, and check the live URL builds from the pushed code. (The code from iterations 2 to 5 is already committed locally; confirm it is pushed.)
- [ ] Smoke test on a real mid-range Android phone and a laptop: audio, latency, 3D Stage, dancers, Arrange (touch and mouse), takes, loops, offline, install. Record the numbers in `docs/performance.md`.
- [ ] Listen to every instrument and the chorus on phone speakers and headphones; fix the worst two.
- [ ] Ask one Ugandan musician, teacher or institution to review the TBC list on the About screen and answer yes or no. Name them only with written consent.
- [ ] Ask 3 to 5 people to try it and keep short, permitted quotes.
- [ ] Film the demo video from `docs/demo-script.md` after re-checking each shot, upload it as public, and paste the link.
- [ ] Add your own `.kiro/settings/mcp.json` (the write was blocked) if you want to show a custom MCP server.
- [ ] Update the Devpost draft from `docs/devpost-submission.md`. Do not submit without checking every field.
