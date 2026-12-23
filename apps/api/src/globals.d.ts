/** Substituted by wrangler's `define` per environment (ADR 0045); `false` only in production. */
declare const __NON_PRODUCTION_FEATURES__: boolean

/** Same mechanism; `true` only in local dev and tests, because the seam forges sessions without a credential. */
declare const __TEST_SEAM__: boolean
