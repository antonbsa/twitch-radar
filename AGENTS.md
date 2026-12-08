# Project Guidance

Rules here are the ones no check catches. Lint, the `check-*` scripts, the test tiers, `.husky/` and `.claude/hooks/` enforce the rest and explain themselves when they fail.

## Project Map

- Monorepo: `apps/api` (Hono on Cloudflare Workers), `apps/web` (React/Vite PWA), `infra` (D1 migrations, scripts), `tests/{api,web}`.
- Tests: `npm run test:api`, `npm run test:unit`, `npm run test:e2e`; one file with `npx vitest run --config <vitest.config.ts|vitest.unit.config.ts|vitest.e2e.config.ts> <file>`.
- Everything committed to the repo is in English.
- A change that adds or amends an ADR altering a flow, component or trade-off updates the `docs/architecture/` or `docs/case-study.md` page that narrates it, in the same change (`grep -rl "<ADR number>" docs/architecture docs/case-study.md`). Those pages name concepts, never paths, so a refactor alone needs no edit there.
- A change that moves or removes a convention, or amends an ADR an instruction cites, updates the `AGENTS.md`, subagent or skill that states it (`grep -rn "<ADR number or name>" AGENTS.md apps infra tests .claude`). `npm run check-docs` only catches dead links, paths and scripts.
- Where guidance goes: a check (lint rule, script, test, hook) whenever the rule is mechanical; else needed on most edits → this file; scoped to a directory → its `AGENTS.md` (plus a `CLAUDE.md` holding `@AGENTS.md`); one task's procedure → a skill whose `description` leads with its trigger; a decision → ADR. `docs/` is application documentation, never an agent procedure.

## Workflow

Issue → ADR/TN if a decision changes → implementation → review → PR → release.

1. **Issue.** Spec-shaped GitHub issues are the source of truth (ADR 0043): problem, resolved solution, acceptance criteria. Every issue gets a milestone: the one the prompt names, else the best fit from `gh api repos/{owner}/{repo}/milestones`, or say none fits and suggest one. Without an issue, a spec-shaped file under `.agents/issues/` works.
2. **Decision.** Work that needs an accepted decision adds or updates an ADR before broad coding.
3. **Implement**, **review**, **PR**, **release** via the matching skills. Merging to `main` deploys preview only; publishing a release deploys production (ADR 0041).

## One Concern Per PR

A PR is one concern that can be reverted on its own: if two fixes could be reverted separately, they are separate PRs. Tests, docs and ADR updates for the concern ship with it; two parts changing the same behavior (one state machine, one API contract) are one concern. A second, independent problem found along the way becomes a new issue or branch. Line count isn't the signal; map each commit in `git log --oneline origin/main..HEAD` to a concern before opening the PR.

## ADRs vs Technical Notes

- ADR: an accepted decision the code is expected to reflect, written when the change is made.
- TN: a researched conclusion that is not an action (including "we considered this and are not doing it"). Suggest one when a thread converges and nothing else captures it; never write one to justify a change happening now. Procedure: [docs/notes/README.md](docs/notes/README.md).
- After adding one or changing its frontmatter, run `npm run docs:index` and record each relation on both files.

## Follow-up Changes

Before finishing a follow-up to work in progress (chat fix, review comment applied by hand), classify each item:

- One-off correction: apply it and move on.
- Pattern or convention change: propose persisting it and wait for explicit confirmation. If confirmed, it becomes a check when it's mechanical, else a line in the relevant `AGENTS.md` or subagent ([ADR 0001](docs/decisions/0001-keep-project-decisions-in-adrs.md)), never an ADR or a file under `.agents/`.

## Commits

- Type by what changed: `feat:` runtime behavior, `fix:` bug fix, `perf:` faster or cheaper with the same behavior, `refactor:` no behavior change, `test:` test-only, `docs:` docs/agent instructions, `ci:` GitHub workflows only, `chore:` tooling/deps/formatting or docs mixed with tooling. Imperative subject that stands alone in `git log --oneline`.
- Body is optional: 1–4 `- ` bullets, one line each, saying why or what's non-obvious (constraint, rejected alternative, side effect), never a file-by-file how.
- Context with a home elsewhere stays there; the branch's first commit points to it in a footer (`Refs: #73, ADR 0049`).
- Merge commits: subject only, plus one bullet if resolving conflicts required a non-obvious choice.
- When your work changed git-tracked files, end the final response with one suggested commit message, kept up to date while iterating on the same uncommitted work; with no tracked change, write nothing about commits. Mention only tracked files (`.env.local` and `.agents/` stay out).
- PR descriptions carry the user's authorship only, with no attribution line.

## Tooling

- `.claude/hooks/guard-bash.mjs` and `guard-write.mjs` hard-enforce rules from these files even in bypass mode. A denial names the rule; follow it instead of rephrasing the command around it. A crashing or non-matching guard fails open silently, so after changing one, pipe a payload into it for each case it should deny, ask and pass (`echo '{"tool_name":"Bash","tool_input":{"command":"..."}}' | node .claude/hooks/guard-bash.mjs`) and check the printed `permissionDecision`.
- `eslint.config.mjs` `ignores` must cover every generated folder (`dist`, `test-results`, ...): an unignored minified bundle makes `npm run lint` hang for 10+ minutes with no error, and `test-results/` only exists after a test run. After adding a build or test output folder, add it there.

## Worktrees and `.agents/`

- Tracked files change in a worktree on a feature branch, never in the `main` checkout (the release commit is the exception). Create one with `npm run worktree:create -- <branch>`, which branches off the latest `origin/main` and installs dependencies; a session that will edit there moves in with `EnterWorktree`, and gives its absolute path to every subagent it delegates to. A worktree made any other way needs `npm install`, then `npm run doctor`.
- Worktrees live at `.agents/worktrees/<branch-name>`. Name the branch after the work (`oauth-cancel-callback`), with no `issue-<n>` prefix. When the work outgrows the name, rename the branch with `git branch -m` and keep the directory: Orca tracks each worktree and its chat by path.
- To check a UI change yourself, run `npm run dev:sandbox` from the worktree in the background with its own `WEB_DEV_PORT`/`API_DEV_PORT`/`API_INSPECTOR_PORT`, then drive `http://localhost:<WEB_DEV_PORT>` with the Playwright MCP and log in through `/sandbox`. Use `localhost`, never `127.0.0.1` (the session cookie is host-bound), and confirm the port is the one you started before trusting what renders: another checkout's server shows its own code and data. Clear seeded data with `POST /api/__test__/reset` before stopping.
- `.agents/` is gitignored scratch space (drafts, worktrees); read it only when a task points at a specific file.
