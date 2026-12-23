#!/usr/bin/env node
/**
 * Fails if the production API or web bundle still contains test-seam or
 * sandbox code, or the preview API bundle test-seam code (ADR 0045, ADR 0046).
 * Builds each with its deploy config into temp directories and searches them
 * for strings only that code carries.
 *
 * Usage: node infra/scripts/check-production-bundle.mjs
 */

import { spawn } from "node:child_process"
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..")
const API_DIR = resolve(REPO_ROOT, "apps/api")
const WEB_DIR = resolve(REPO_ROOT, "apps/web")

// Strings that exist only in excluded code: fixed identities, handler bodies, i18n keys.
// Not route paths: esbuild leaves the dead `if (false)` branch in the API bundle
// unminified, so a path literal there is unreachable but still greppable.
const TEST_SEAM_STRINGS = ["usr_e2e", "e2e_twitch_user"]
const FORBIDDEN = {
  api: ["Invalid persona", "usr_sandbox_", "sbx_bc_", ...TEST_SEAM_STRINGS],
  previewApi: TEST_SEAM_STRINGS,
  web: ["__sandbox__", "sandbox.persona", "usr_sandbox_"],
}

function run(command, args, cwd) {
  return new Promise((_resolve, reject) => {
    const child = spawn(command, args, { cwd })
    let output = ""
    child.stdout.on("data", (chunk) => (output += chunk))
    child.stderr.on("data", (chunk) => (output += chunk))
    child.on("error", reject)
    child.on("close", (code) => {
      if (code === 0) _resolve()
      else reject(new Error(`${command} ${args.join(" ")} failed:\n${output}`))
    })
  })
}

function buildApi(env, outDir) {
  return run(
    "npx",
    ["wrangler", "deploy", "--env", env, "--dry-run", "--outdir", outDir],
    API_DIR,
  )
}

function filesIn(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(js|mjs|html)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
}

function findForbidden(dir, strings) {
  const contents = filesIn(dir).map((file) => readFileSync(file, "utf8"))
  return strings.filter((s) => contents.some((text) => text.includes(s)))
}

const workDir = mkdtempSync(join(tmpdir(), "bundle-check-"))
try {
  const webOut = join(workDir, "web")
  const apiOut = join(workDir, "api")
  const previewApiOut = join(workDir, "preview-api")

  // wrangler's dry run still validates the assets directory, so it must exist.
  mkdirSync(resolve(WEB_DIR, "dist"), { recursive: true })
  const builds = await Promise.allSettled([
    run("npx", ["vite", "build", "--outDir", webOut, "--emptyOutDir"], WEB_DIR),
    buildApi("production", apiOut),
    buildApi("preview", previewApiOut),
  ])
  const failed = builds.find((build) => build.status === "rejected")
  if (failed) throw failed.reason

  const leaks = [
    ...findForbidden(apiOut, FORBIDDEN.api).map((s) => `api: ${s}`),
    ...findForbidden(previewApiOut, FORBIDDEN.previewApi).map(
      (s) => `preview api: ${s}`,
    ),
    ...findForbidden(webOut, FORBIDDEN.web).map((s) => `web: ${s}`),
  ]
  if (leaks.length > 0) {
    console.error(
      `Deployed bundle contains code it must exclude:\n${leaks.map((l) => `  ${l}`).join("\n")}\nGuard test-seam code with __TEST_SEAM__ and sandbox code with __NON_PRODUCTION_FEATURES__ (ADR 0045).`,
    )
    process.exitCode = 1
  } else {
    console.log(
      "Production bundles contain no test-seam or sandbox code, and preview no test-seam code",
    )
  }
} finally {
  rmSync(workDir, { recursive: true, force: true })
}
