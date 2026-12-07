# apps/web

Frontend conventions for the React/Vite PWA.

## Internationalization (ADR 0044)

- Lint catches literal JSX text and attributes, and `npm run check-i18n` the three catalogs' drift; toast and error messages are on you, so route them through `useLanguage().t()` too. Text that embeds JSX uses `interpolateNodes` (`lib/i18n-react.tsx`).
- The service worker and the backend (`NotificationJobMessage`'s `{titleKey, bodyKey, params, lang}`) pass catalog keys, not literal text. A hook or handler that resolves user-facing text returns a key for its caller to look up, unless it is the one place rendering it.

## Component placement

`npm run check-web-components` enforces the levels: a page-only component lives in `src/routes/<page>/components/`, what two or more pages import lives in `src/components/` (themed groups `shell/` and `categories/`, the rest flat). Page-only hooks and helpers sit beside the page's `index.tsx`.

## Data and state

- Mutations invalidate the relevant query key on success (see `hooks/use-preferences.tsx`). `useSessionAwareMutation` already marks the session expired on a 401.
- A user-triggered mutation reports failure through `showMutationErrorToast` (`lib/error-toast.ts`), silent on a 401 so the reconnect flow is the only feedback. When the same mutation also runs automatically (follow sync on load/resume), attach the toast at the user action's `mutate()` call so background runs stay silent.
- `types/*.ts` mirror the API's snake_case wire shapes by hand (ADR 0028); `tests/contracts/mirrors.test-d.ts` pins each mirror to its API contract at typecheck, so a new mirrored type gets an entry there.
- `hooks/use-push-notifications.ts` is the single push state machine (ADR 0027); extend it rather than adding a second push-state source. `lib/push.ts` holds the Push API mechanics.

## shadcn primitives

`components/ui/` is copied source: edit it directly. Before running `npx shadcn add <component>`, use the shadcn-add skill.
