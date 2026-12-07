# Project Guidance

Rules here are the ones no check catches. Lint, the `check-*` scripts, the test tiers, `.husky/` and `.claude/hooks/` enforce the rest and explain themselves when they fail.

## Project Map

- Monorepo: `apps/api` (Hono on Cloudflare Workers), `apps/web` (React/Vite PWA), `infra` (D1 migrations, scripts), `tests/{api,web}`. Package rules live in the nearest nested `AGENTS.md`.
- Decisions: `docs/decisions` (ADRs). Research conclusions: `docs/notes` (TNs). HTTP surface: [docs/reference/api-contract.md](docs/reference/api-contract.md). D1 schema map: [docs/reference/database.md](docs/reference/database.md). Running locally, ports, tunnels: [docs/guides/run-locally.md](docs/guides/run-locally.md). Human narrative: [docs/README.md](docs/README.md).
- Domain vocabulary (Channel State, Snapshot, Event, Stale Event, State Change): [GLOSSARY.md](GLOSSARY.md). Use these terms in names and comments.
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

## Language

Chat replies follow the user's language in that turn. Everything that lands in the repo (code, identifiers, comments, commits, docs, issue/PR text) is English.

## Code Comments

A comment carries only what the code can't: the why (business rule, third-party bug, trade-off, legacy constraint), a pitfall that looks safe to simplify, an invariant the types don't express, or a reference worth following. Keep it to 1-2 lines; extract a well-named function instead of writing long prose.

- A comment describing a function goes in `/** */` directly above it; `//` is for bodies. Add `@param`/`@returns` only for meaning the types don't carry (a unit, an encoding, a sentinel).
- A durable decision gets a one-line ADR pointer, e.g. `// ... (ADR 0033)`. Alternatives considered go in the commit message or PR.
- Update or remove comments the code outgrew, and say so in your summary.

## Commits

- Type by what changed: `feat:` runtime behavior, `fix:` bug fix, `docs:` docs/agent instructions, `test:` test-only, `chore:` tooling/deps/formatting or docs mixed with tooling, `refactor:` no behavior change. Imperative subject that stands alone in `git log --oneline`.
- Body is optional: 1–4 `- ` bullets, one line each, saying why or what's non-obvious (constraint, rejected alternative, side effect), never a file-by-file how.
- Context with a home elsewhere stays there; the branch's first commit points to it in a footer (`Refs: #73, ADR 0049`).
- Merge commits: subject only, plus one bullet if resolving conflicts required a non-obvious choice.
- When your work changed git-tracked files, end the final response with one suggested commit message, kept up to date while iterating on the same uncommitted work; with no tracked change, write nothing about commits. Mention only tracked files (`.env.local` and `.agents/` stay out).
- PR descriptions carry the user's authorship only, with no attribution line.

## Env Vars

- Dev env vars live at the repo root: `.env.development` (committed placeholders) and `.env.local` (gitignored, real values; only `TWITCH_CLIENT_ID`/`TWITCH_CLIENT_SECRET` need real ones). `infra/scripts/dev/load-env.mjs` is the one resolver for them; don't add another parser. Precedence and ports: [run-locally](docs/guides/run-locally.md#which-file-wins).
- The Vite `/api` dev proxy always targets `http://localhost:<API_DEV_PORT>`, never `PUBLIC_URL`: with a tunnel `PUBLIC_URL` it would loop back through the tunnel into itself.
- `PUBLIC_URL` is the single origin for API and web in every environment ([ADR 0037](docs/decisions/0037-single-public-url-same-origin-deployment.md)); the Twitch redirect URI and EventSub callback derive from it.
- Both test tiers pass only `--env-file .env.development` to `wrangler dev`: `.env.local` is absent in CI, and a missing path makes wrangler exit at once (surfacing as vitest's "No test files found").
- `.env.local` and `.env.production` in the main worktree exist nowhere else and every worktree's `npm run dev` reads them live. If a task seems to need changing one, stop and ask.
- `npm run dev:sandbox` points the worker at its own fake Helix (ADR 0046); use the sandbox skill to log in as a persona or emit events.

## Engineering

- Build the simplest thing that fully meets the current requirement, end to end; add capability on top of something that already works. No speculative abstractions, config or indirection.
- Small is fine, throwaway isn't: the simplest version should be one you'll extend, not one you'll replace.
- Before writing your own code, use what the project's dependencies already offer (check their docs and types), then a well-maintained library; a new dependency needs a reason.
- For a design with no precedent in the codebase, follow how established products solve it.

## iOS PWA Is The Primary Platform

Design and verify every feature for the installed iOS PWA first. Treat a web-platform API as missing on iOS until it has worked there: unit tests, e2e (Chromium) and MDN all pass while the installed PWA does nothing. Notifications are the usual case: on installed iOS 18.7 `registration.getNotifications()` lists nothing, a repeat `tag` doesn't replace the earlier notification, `event.notification.data` can be empty at click time (ADR 0055), and an offline device loses pushes.

- Verify on an iPhone: install the PWA through the dev tunnel (`PUBLIC_URL` in `.env.local`), enable push in the app, send with `npm run mock-eventsub` (15 min cooldown per channel), and keep the phone online. A dev server restart changes the tunnel URL, so reinstall and re-enable push.
- Where iOS can't do something, record the limit in the feature's ADR and PR.

## No Backward-Compatibility Code (Pre-launch)

When a schema or format changes, update existing records in the same change (a backfill `UPDATE` in the migration) so the new invariant is the only supported state; write no code that accepts the old one. Legitimately optional fields are exempt. Revisit once the app has real users.

## Tests

- `tests/api`: real HTTP against `wrangler dev` plus an in-process mock Twitch, on throwaway D1/KV. `tests/web/e2e`: Playwright against `wrangler dev` + `vite dev` on the shared dev D1/KV. `tests/web/unit`: pure functions, no servers. Each tier's `globalSetup` boots and tears down everything (ADR 0025); new process-orchestration logic goes in `tests/shared/setup/process-lifecycle.ts`.
- CI runs every tier on every push, and each run pays the full `globalSetup`. Iterate with a filter, then run each affected full tier once after a large chunk of work:
  ```bash
  npx vitest run --config vitest.config.ts tests/api/notifications.test.ts -t "snooze"
  npx vitest run --config vitest.e2e.config.ts tests/web/e2e/alerts.spec.ts
  npx vitest run --config vitest.unit.config.ts tests/web/unit/format.test.ts
  ```
- Only the e2e tier retries (once, on CI); a test that keeps needing its retry is a bug to fix, and the API and unit tiers never get retries.
- A failing same-repo PR run comments a link to its published report (html report, server logs, screenshots, traces; ADR 0060). Read it before reproducing a CI failure locally.
- The tiers use fixed ports shared by every worktree: another session's run holding them is contention, so leave it running.

## Tooling

- `.claude/hooks/guard-bash.mjs` and `guard-write.mjs` hard-enforce rules from these files even in bypass mode. A denial names the rule; follow it instead of rephrasing the command around it. A crashing or non-matching guard fails open silently, so after changing one, pipe a payload into it for each case it should deny, ask and pass (`echo '{"tool_name":"Bash","tool_input":{"command":"..."}}' | node .claude/hooks/guard-bash.mjs`) and check the printed `permissionDecision`.
- `eslint.config.mjs` `ignores` must cover every generated folder (`dist`, `test-results`, ...): an unignored minified bundle makes `npm run lint` hang for 10+ minutes with no error, and `test-results/` only exists after a test run. After adding a build or test output folder, add it there.

## Worktrees and `.agents/`

- Tracked files change in a worktree on a feature branch, never in the `main` checkout (the release commit is the exception). Create one with `npm run worktree:create -- <branch>`, which branches off the latest `origin/main` and installs dependencies; a session that will edit there moves in with `EnterWorktree`, and gives its absolute path to every subagent it delegates to. A worktree made any other way needs `npm install`, then `npm run doctor`.
- Worktrees live at `.agents/worktrees/<branch-name>`. Name the branch after the work (`oauth-cancel-callback`), with no `issue-<n>` prefix. When the work outgrows the name, rename the branch with `git branch -m` and keep the directory: Orca tracks each worktree and its chat by path.
- To check a UI change yourself, run `npm run dev:sandbox` from the worktree in the background with its own `WEB_DEV_PORT`/`API_DEV_PORT`/`API_INSPECTOR_PORT`, then drive `http://localhost:<WEB_DEV_PORT>` with the Playwright MCP and log in through `/sandbox`. Use `localhost`, never `127.0.0.1` (the session cookie is host-bound), and confirm the port is the one you started before trusting what renders: another checkout's server shows its own code and data. Clear seeded data with `POST /api/__test__/reset` before stopping.
- `.agents/` is gitignored scratch space (drafts, worktrees); read it only when a task points at a specific file.
