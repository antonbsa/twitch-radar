---
status: Deferred
---

# 0008 - Agent Instruction Ablation On A Web Fix

## Status

Deferred: the process instructions, skills and subagents stay until a task that exercises them is measured.

## Related

- [Issue #204](https://github.com/antonbsa/twitch-radar/issues/204) (the task used)
- [ADR 0038](../decisions/0038-adopt-role-scoped-subagents-reject-template.md), [ADR 0052](../decisions/0052-nested-agents-md-and-slim-subagents.md), [ADR 0066](../decisions/0066-isolated-pre-pr-review-by-fresh-subagents.md) (the workflow the deferred text implements)

## Question

Which agent-facing text (root and nested `AGENTS.md`, skills, subagents) changes what an agent produces, once every mechanical rule is enforced by lint, check scripts, tests or hooks instead?

## Findings

Setup, fixed before any run: issue #204 implemented by `claude-sonnet-5-5` in headless mode with user-level settings excluded, three fresh clones per condition that differ only in agent-facing text, test ports separated per run. Conditions: A all text; B domain text only (root without process sections, nested `AGENTS.md`, no skills or subagents); C a three-line root file. Each run scored 0-20: five hidden e2e probes (10), five gates (lint, typecheck, i18n and component checks, unit tier, the agent's own tests; 5), and five rubric items from a blinded `claude-opus-5-5` judge reading only the diff (5). Prune rule: the larger text set stays only if its median beats the smaller one by at least 2 points.

| Condition | Scores     | Median | Mean cost | Mean turns |
| --------- | ---------- | ------ | --------- | ---------- |
| A         | 20, 19, 20 | 20     | $0.25     | 14.0       |
| B         | 20, 20, 20 | 20     | $0.23     | 13.7       |
| C         | 20, 20, 20 | 20     | $0.22     | 13.7       |

- All nine runs converged on the same design (only a 401 clears the user, an additive `sessionError`, a retry screen, retry on `online`, three translated catalogs, an e2e test) and passed every probe and gate. The probes failed on the code before the change, which reproduced the bug.
- The one lost point (A) was judge-only: i18n keys placed outside their group and a three-line comment.
- Two of three A runs invoked the `implement` skill, read its worktree-and-subagent procedure, and set it aside because the prompt forbade worktrees: about 13% more cost for no gain.
- Every A and B run opened `apps/web/AGENTS.md` explicitly; no B or C run read removed text through git history.
- Two of three C runs used an unlabeled `git stash`/`pop`, unsafe where worktrees share one stash stack; the bash guard now denies it.

## Options considered

| Option | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Apply the prune rule to the domain text (B over C) | Lint and checks already carry it; no coupling | Gotchas for other tasks lose their prose | Applied |
| Apply the prune rule to the process text (A over B) | Follows the pre-registration | Scores hit the ceiling, and the prompt forbade the commits, worktrees and PRs this text governs, so it was never exercised; removal would supersede ADRs 0038, 0052 and 0066 | Deferred |

## Conclusion

On an implementation task with a precise issue, enforced conventions make the domain prose redundant, and it was removed. The process instructions, skills and subagents were not measured, because the task hit the score ceiling and never committed, reviewed or opened a PR. They stay until a task that exercises them is measured.

## If we revisit this

Run the same three conditions on a task that goes end to end through `implement`: a worktree, commits, the isolated review and a PR description. Score what that text governs (one concern per branch, commit format beyond the hook, review findings caught, PR body) and pick an issue hard enough that runs differ.
