# infra

## Migrations

- Generate migrations with `npm run migrations:create`. Wrangler tracks applied migrations by **filename** in `d1_migrations`, not content, so a migration keeps the name it was first generated with ([ADR 0059](../docs/decisions/0059-timestamp-prefixed-d1-migrations.md)).
- Parallel branches share a snapshot `prevId`, so the second to merge fails `npm run db:check -w @twitch-radar/api` or `npm run check-migrations` even with distinct filenames. Treat that failure as this collision, not a flaky check. Fix: merge `main`, take `main`'s `meta/_journal.json`, delete your own `.sql` and its `meta/<prefix>_snapshot.json` noting the filename, run `migrations:create` again on the merged baseline, then rename the new `.sql`, snapshot and journal `tag` back to the noted prefix. Edit nothing else in the journal.

## Local D1 already recorded the old filename

Symptom: right after regenerating a migration, `npm run db:setup` fails with `duplicate column name: ... : SQLITE_ERROR`, while `db:check` and `check-migrations` pass. Local D1 applied it under its first filename and re-runs it under the new one.

1. Restore the original filename in the `.sql`, the snapshot and the journal `tag`. This mutates nothing.
2. If the file must keep the new name and the SQL is unchanged, repoint the tracking row (a mutating `d1 execute`, so confirm first):
   ```bash
   cd apps/api
   npx wrangler d1 execute twitch-radar-dev --local \
     --command "UPDATE d1_migrations SET name = '<new_filename>.sql' WHERE name = '<old_filename>.sql'"
   ```
3. If the SQL also changed, repointing hides a stale schema: delete `apps/api/.wrangler/state/v3/d1` and rerun `npm run db:setup`, which wipes local sessions and synced channel data.

Verify with `npm run db:setup`: it reports "No migrations to apply!" or applies only the genuinely new ones.
