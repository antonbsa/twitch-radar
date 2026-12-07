import path from "node:path"
import { fileURLToPath } from "node:url"
import js from "@eslint/js"
import { FlatCompat } from "@eslint/eslintrc"

import prettierConfig from "./prettier.config.mjs"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
})

export default [
  {
    ignores: [
      "**/.wrangler/**",
      "**/node_modules/**",
      "**/dist/**",
      "**/test-results/**",
      ".agents/**",
      "tests/web/e2e/scratch/**",
    ],
  },
  ...compat.extends("@rocketseat/eslint-config/react"),
  {
    rules: {
      "prettier/prettier": ["error", prettierConfig],
    },
  },
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["./*", "../*"],
              message: 'Use the "@/" alias instead of a relative import.',
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message:
            "Call the API through a hook in hooks/ built on lib/api.ts (useQuery/useSessionAwareMutation), so a 401 marks the session expired.",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXText[value=/[A-Za-z]{2,}/]",
          message:
            "User-visible text goes through the i18n catalog: add a key to public/locales/{en,es,pt-BR}.json and render useLanguage().t() (ADR 0044).",
        },
        {
          selector:
            "JSXAttribute[name.name=/^(placeholder|aria-label|title|alt)$/] > Literal[value=/\\S/]",
          message:
            "User-visible attribute text goes through the i18n catalog: useLanguage().t() (ADR 0044).",
        },
        {
          selector:
            "JSXOpeningElement[name.name=/^(button|Button)$/] JSXAttribute[name.name='className'] Literal[value=/\\bcursor-pointer\\b/]",
          message:
            "Buttons already get a pointer cursor from the base layer in src/index.css; cursor-pointer is only for clickable non-buttons.",
        },
      ],
    },
  },
  {
    // The only two raw requests: the API wrapper itself, and the locale catalogs it can't serve.
    files: ["apps/web/src/lib/api.ts", "apps/web/src/lib/i18n.ts"],
    rules: { "no-restricted-globals": "off" },
  },
  {
    // shadcn primitives are copied source; their sr-only labels are routed through t() by hand (shadcn-add skill).
    files: ["apps/web/src/components/ui/**"],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: ["apps/api/src/**/*.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message:
            "Read validated config through AppConfig (c.var.config), derived in src/env.ts; Workers have no process.env.",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          // A rethrow reaches errorResponse() or the runtime, so only a swallowing catch needs its own report.
          selector:
            "CatchClause:has(CallExpression[callee.object.name='logger'][callee.property.name='error']):not(:has(CallExpression[callee.name=/^(recordFailure|reportFailure)$/])):not(:has(ThrowStatement))",
          message:
            "A catch that logs with logger.error also calls recordFailure(<same message>, error) from lib/alerting.ts; otherwise the failure never reaches Sentry or Slack (ADR 0047).",
        },
        {
          selector:
            "CallExpression[callee.property.name='catch']:has(CallExpression[callee.object.name='logger'][callee.property.name='error']):not(:has(CallExpression[callee.name=/^(recordFailure|reportFailure)$/]))",
          message:
            "A .catch that logs with logger.error also calls recordFailure(<same message>, error) from lib/alerting.ts; otherwise the failure never reaches Sentry or Slack (ADR 0047).",
        },
      ],
    },
  },
  {
    files: ["tests/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name='only'][callee.object.name=/^(it|test|describe)$/]",
          message:
            "A focused test makes CI skip the rest of the file; remove .only before committing.",
        },
      ],
    },
  },
  {
    files: ["tests/web/e2e/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "CallExpression[callee.property.name='only'][callee.object.name=/^(it|test|describe)$/]",
          message:
            "A focused test makes CI skip the rest of the file; remove .only before committing.",
        },
        {
          // The tier drives Playwright from vitest, so `expect` is chai and these throw `Invalid Chai property` at runtime.
          selector:
            "CallExpression[callee.property.name=/^(toBeVisible|toBeHidden|toBeAttached|toBeEnabled|toBeDisabled|toBeChecked|toBeFocused|toBeEditable|toBeEmpty|toBeInViewport|toHaveAttribute|toHaveText|toContainText|toHaveValue|toHaveValues|toHaveClass|toHaveCount|toHaveCSS|toHaveId|toHaveURL|toHaveTitle|toHaveJSProperty|toHaveScreenshot)$/]",
          message:
            "Playwright's locator matchers don't exist here (vitest's chai expect). Use expectVisible/expectHidden from e2e/setup/assertions.ts, or await the value and compare: expect(await link.getAttribute('href')).toBe(...), expect(await locator.count()).toBe(0).",
        },
      ],
    },
  },
]
