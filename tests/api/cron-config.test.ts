import { readFileSync } from "node:fs"
import { parse } from "jsonc-parser"
import { expect, test } from "vitest"
import { CRON_MINUTELY } from "../../apps/api/src/crons"

interface WranglerEnv {
  triggers?: { crons?: string[] }
}

// Cloudflare caps cron triggers account-wide, so a new job goes in the minute
// table in crons.ts, never as another wrangler trigger (ADR 0057).
test("every wrangler environment has exactly the one minutely cron trigger", () => {
  const config = parse(
    readFileSync(
      new URL("../../apps/api/wrangler.jsonc", import.meta.url),
      "utf8",
    ),
  ) as WranglerEnv & { env: Record<string, WranglerEnv> }

  const triggers = Object.fromEntries([
    ["top-level", config.triggers?.crons],
    ...Object.entries(config.env).map(([name, env]) => [
      name,
      env.triggers?.crons,
    ]),
  ])
  for (const crons of Object.values(triggers)) {
    expect(crons).toEqual([CRON_MINUTELY])
  }
})
