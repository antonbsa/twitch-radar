<!--
Title: follow the Conventional Commits prefixes from the root AGENTS.md "Commits" section
(feat:, fix:, perf:, refactor:, test:, docs:, ci:, chore:), e.g. "feat: add stale-follow re-sync cron"
-->

## Summary

<!-- The problem/context and the changes made to address it - objective, only what's relevant to review.
     Bullet points are encouraged for listing the changes; lead with a sentence or two of prose when
     framing the problem/context, or when a bullet would otherwise need its own justification to make sense.
     Design-decision rationale that needs its own record belongs in an ADR (linked in References), not here. -->

## Impact

<!-- The specific effect this PR causes: a capability that now exists, a bug that's now fixed, a behavior
     that's now different - for users or the system. Be precise about the actual effect, not a before/after
     template to fill in. Attach proof (command output, screenshots, benchmark numbers) only to substantiate
     that specific claim - not as a standalone test/lint recap.
     Skip/mark N/A for changes with no external effect (e.g. pure refactor, docs). -->

## Merge risk

<!-- One line: reversibility and blast radius, e.g. "Two-way door · Blast radius: web".
     Two-way door: reverting the PR restores the prior state. One-way door: a revert alone doesn't
     (a D1 migration applied in production, a changed API contract an installed PWA already calls,
     a renamed KV key) - for those, add how to recover.
     Blast radius: one word for what breaks if this is wrong (none, docs, tooling, web, api, data, notifications).
     Optionally, a bullet per likely ramification (e.g. iOS PWA behavior, a manual step before deploy). -->

## References

<!-- Issue: Closes #123 / Refs #123
     Spec/ADR (one per line, if more than one):
     - link to a spec or ADR this implements or changes
     - link to another, if applicable
     Delete lines/section that don't apply. -->

## Checklist

<!-- Check what applies. If a box can't be checked, explain why in a sub-bullet
     (e.g. "manual only - no automated coverage for push permission prompts"). -->

- [ ] Added/updated automated tests (`tests/api` and/or `tests/web`) covering this change (if not docs-only, config-only, etc.)
- [ ] Includes a D1 migration, `wrangler.jsonc`/cron change, or a new/changed env var - called out in Summary
- [ ] Updates ADRs/docs if this changes accepted behavior or a prior decision

## How to test

<!-- Steps for a reviewer to manually reproduce/verify this, if applicable. -->

## Additional context (optional)
