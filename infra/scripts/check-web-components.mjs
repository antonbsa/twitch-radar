#!/usr/bin/env node
/**
 * Fails if a web component sits at the wrong level: a module in
 * `src/components/` (outside `ui/`) imported by only one page belongs in that
 * page's `routes/<page>/components/`, and a page's `components/` module
 * imported from anywhere else belongs in `src/components/`.
 *
 * Usage: node infra/scripts/check-web-components.mjs
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..")
const SRC = resolve(REPO_ROOT, "apps/web/src")

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return walk(path)
    return /\.tsx?$/.test(name) ? [path] : []
  })
}

/** Resolves an `@/...` specifier the way Vite's alias does. */
function resolveAlias(specifier) {
  const base = join(SRC, specifier.slice(2))
  const candidates = ["", ".tsx", ".ts", "/index.tsx", "/index.ts"]
  return candidates
    .map((ext) => base + ext)
    .find((p) => existsSync(p) && statSync(p).isFile())
}

/** `routes/<page>` for a file under a page, else null (shared code). */
function pageOf(file) {
  const m = relative(SRC, file).match(/^routes\/([^/]+)\//)
  return m ? `routes/${m[1]}` : null
}

const IMPORT = /(?:from\s+|import\s*\(\s*)["'](@\/[^"']+)["']/g
const importers = new Map()
for (const file of walk(SRC)) {
  for (const [, specifier] of readFileSync(file, "utf8").matchAll(IMPORT)) {
    const target = resolveAlias(specifier)
    if (!target) continue
    if (!importers.has(target)) importers.set(target, new Set())
    importers.get(target).add(file)
  }
}

const errors = []
for (const [target, from] of importers) {
  const rel = relative(SRC, target)
  const owners = new Set([...from].map((f) => pageOf(f) ?? "shared"))

  if (rel.startsWith("components/") && !rel.startsWith("components/ui/")) {
    const [only] = owners
    if (owners.size === 1 && only !== "shared") {
      errors.push(
        `src/${rel}: only ${only} imports it; move it to src/${only}/components/`,
      )
    }
  }

  const page = pageOf(target)
  if (page && rel.startsWith(`${page}/components/`)) {
    const outside = [...owners].filter((o) => o !== page)
    if (outside.length > 0) {
      errors.push(
        `src/${rel}: imported outside ${page} (${outside.join(", ")}); move it to src/components/`,
      )
    }
  }
}

if (errors.length > 0) {
  console.error(`web component placement check failed (${errors.length}):`)
  for (const error of errors) console.error(`  ${error}`)
  process.exit(1)
}
console.log(
  `web component placement ok: ${importers.size} imported modules checked`,
)
