# apps/web

Frontend conventions for the React/Vite PWA (Tailwind v4, shadcn/ui, TanStack Query, React Router v7).

## Internationalization (ADR 0044)

- Lint catches literal JSX text and attributes, and `npm run check-i18n` the three catalogs' drift; toast and error messages are on you, so route them through `useLanguage().t()` too. Text that embeds JSX uses `interpolateNodes` (`lib/i18n-react.tsx`).
- The service worker (`public/service-worker.js`) and the backend (`NotificationJobMessage`'s `{titleKey, bodyKey, params, lang}`) also pass catalog keys, not literal text. A hook or handler that resolves user-facing text returns a key for its caller to look up, unless it is the one place actually rendering it.

## Component placement

`npm run check-web-components` enforces the levels: a page-only component lives in `src/routes/<page>/components/`, what two or more pages import lives in `src/components/` (themed groups `shell/` and `categories/`, the rest flat). Page-only hooks and helpers sit beside the page's `index.tsx`.

## Data and state

- Mutations invalidate the relevant query key on success (see `hooks/use-preferences.tsx`).
- `useSessionAwareMutation` is what marks a session expired on a 401; don't write a separate 401 handler.
- A user-triggered mutation reports failure through `showMutationErrorToast` (`lib/error-toast.ts`), which stays silent on a 401 so the reconnect flow is the only feedback. Attach toasts at the user action's `mutate()` call site when the same mutation also runs automatically (e.g. follow sync on load/resume), so background runs stay silent.
- API calls go through `lib/api.ts`'s `api.get/post/delete` wrapper (same-origin via the Vite dev proxy). Errors are typed with `ApiRequestError`/`ApiErrorBody` from `lib/errors.ts`, matching the API's error envelope (ADR 0009).
- `types/*.ts` mirror `apps/api`'s snake_case wire shapes by hand instead of importing across the workspace boundary (ADR 0028). When a response shape changes, update the mirrored type too.
- `hooks/use-push-notifications.ts` is the single state machine (checking/unsupported/denied/not-enabled/enabled) for the enable/disable flow (ADR 0027); extend it rather than adding a second push-state source. `lib/push.ts` holds the Push API mechanics (SW registration, subscribe, the `localStorage` subscription-id cache).

## shadcn primitives

`components/ui/` is copied source, not an upgradeable dependency: edit it directly.

Before running `npx shadcn add <component>`, use the [shadcn-add](../../.claude/skills/shadcn-add/SKILL.md) skill: the CLI misconfigures paths, imports and dependencies here.
