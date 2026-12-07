# apps/api

Backend conventions for the Hono + Drizzle + D1/KV/Queues Worker.

## Database access

- Handlers use the per-request `c.var.db`; a new repository is a class in `db/repositories/<entity>.ts` wired into `Database` in `db/index.ts`. `db/repositories` stays flat because repositories are shared across features.
- Timestamps are ISO-8601 UTC strings (`new Date().toISOString()`), in `*_at` text columns and in repository params like `now`/`cutoff`, never epoch numbers or `Date`s.
- [docs/reference/database.md](../../docs/reference/database.md) maps tables, relations, unique keys and status values; nothing checks it against `db/schema.ts`, so a change to any of those updates the page in the same change.

## D1 query limits

D1 allows at most **100 bound parameters per query**, and SQLite in tests has no such limit, so an unbatched `inArray(column, ids)` passes locally and fails in production. Chunk any `ids` that may exceed 100:

```ts
const BATCH_SIZE = 100
for (let i = 0; i < ids.length; i += BATCH_SIZE) {
  const rows = await db
    .select()
    .from(table)
    .where(inArray(col, ids.slice(i, i + BATCH_SIZE)))
    .all()
  results.push(...rows)
}
```

## D1 debug queries

For a debugging question ("does row X exist"), run the query yourself against the local dev database and report the result. This exact shape runs without a prompt:

```bash
cd apps/api && npx wrangler d1 execute twitch-radar-dev --local --command "SELECT * FROM notification_snoozes WHERE user_id = '...'"
```

Anything beyond a single `SELECT` needs the user's yes every time, even locally: say what it changes and where first.

## Source layout

- Code is grouped by feature in `src/features/<name>/`: `routes.ts`, plus that feature's services, queue/cron jobs and types. Code two or more features use goes in `src/lib/` or `src/http/`; the Twitch client stays in `services/twitch/`, one file per resource.
- Types live with their owner (a row shape in its repository, a queue message in its feature's `types.ts`); a repeated copy drifts without a compile error.
- Response contracts (zod) live in `src/contracts/`, one file per feature, and handlers build bodies with `satisfies <Contract>` (ADR 0067). A new route gets its `ROUTE_CONTRACTS` entry in `contracts/registry.ts` (`{}` for no JSON body); `tests/api/contract-coverage.test.ts` fails otherwise.

## Route handlers

- Validate input with a local `zod` schema and `.safeParse`, throw `ApiError(status, code, message)`, respond with `jsonResponse(...)` (see `features/preferences/routes.ts`). Mount authenticated groups on `authedRouter()` from `http/handlers.ts`.
- Preference- and subscription-like rows (`channel_category_preferences`, `global_category_preferences`, `monitored_channels`) are idempotent lifecycle resources: create upserts and revives a disabled row, delete soft-disables via `disabled_at` (ADRs 0029, 0030). A new resource of that shape follows the same lifecycle.
- `TwitchEventQueueMessage` and `NotificationJobMessage` are discriminated unions (ADRs 0032, 0034): extend the union for a new event or job shape.
- [docs/reference/api-contract.md](../../docs/reference/api-contract.md) indexes the HTTP surface at convention level. Update it in the same change when a route is added, removed or renamed, or the auth/error/idempotency convention changes.

## KV gotchas

- `put(key, value, { expirationTtl })` rejects a TTL under 60 seconds only at runtime against the real worker, so the route silently 500s. For a shorter window, store a timestamp with a 60s TTL and compare elapsed time. Verify a new TTL through `tests/api`, not typecheck.
- `clearDatabase()` wipes D1 and `session:*` KV keys only, and most `tests/api` files share `E2E_USER_ID`. A new user-keyed KV namespace is cleared in both reset paths of `handleTestReset` (`http/test-seam/reset.ts`): the `scope: "all"` prefix scan and the scoped single-key delete. A single-file run can pass while the full `npm run test:api` exposes the leak.

## Error alerting

- Lint requires `recordFailure` in every swallowing `catch` that calls `logger.error`; a failure logged any other way (a helper, a `logger.warn` that should page) still needs it. `scheduled` isn't wrapped by `withSentry` (Free plan's 10ms cron CPU), so `recordFailure` is its only path to Sentry (ADR 0047).
- A promise handed to `waitUntil` catches its own error and reports it with `reportFailure` (see `persistFollowedChannelsSyncDeferred`): a rejection there reaches no handler.
- `transientKind` in `lib/alerting.ts` downgrades known Cloudflare blips to a non-paging warning. Match specific platform messages only, or a real bug stops paging.
- Verify for real with `npx wrangler tail --env preview` while forcing the failure; setup in [docs/operations/secrets.md](../../docs/operations/secrets.md).

## Scheduled jobs

A new scheduled job adds an entry to the minute table in `src/crons.ts` and a `scheduledJobLogFields` name; `tests/api/cron-config.test.ts` fails on any extra `wrangler.jsonc` trigger, since Cloudflare caps them account-wide (ADR 0057).
