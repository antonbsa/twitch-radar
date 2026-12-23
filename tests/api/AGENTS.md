# tests/api

## Where things live

- Mock Twitch handlers (`onStreams`, `onFollowedStreams`, `onPush`, ...) are methods on the orchestrator in `setup/orchestrator.ts`; a new Twitch endpoint gets a handler there, not a new server.
- Read a response body through `expectConforms` / `expectApiError` from `setup/contract.ts` wherever the route has a contract (ADR 0067), not through an `as { ... }` cast.
- `contract-coverage.test.ts` loads `buildApp()` under Node with `__NON_PRODUCTION_FEATURES__` set to `false`, so a Workers-only global used at import time in `app.ts`'s graph makes it fail to load.
- Test data goes in through the test seam: `tests/shared/seam-client.ts` calls `apps/api/src/http/test-seam/{seed,reset,inspect}.ts`, compiled out of preview and production builds (ADR 0045).

## Seeding a new field or record kind

The worker is a separate process, so a field missing from the seam handler is dropped silently. A new field touches both sides: the `Seed*Input` types, DB writes, cleanup and reads in `test-seam/seed.ts`, `reset.ts` and `inspect.ts`, and the typed helpers and `InspectResponse` in `seam-client.ts`. Verify with a test that seeds the field and reads it back through `inspect` or the API.

## In-process D1 tests

- Default to HTTP against the worker. Reach for an in-process D1 (`getPlatformProxy`, migrated by `applyLocalMigrations` in `tests/shared/setup/process-lifecycle.ts`) only for timing between a module's own steps that HTTP can't trigger (example: `channel-state-race.test.ts`). It imports `apps/api/src` directly, so env parsing and bindings wiring never run: verify anything beyond the module's own logic through HTTP.
- `wrangler --persist-to <dir>` writes under `<dir>/v3`, while the proxy's `persist.path` is that `v3` root; a mismatch shows as no tables, so keep the table-list assertion in `beforeAll`.
