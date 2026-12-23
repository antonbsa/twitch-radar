# API Contract

Transversal conventions for `apps/api`'s HTTP surface, plus an index of what exists. This is not a substitute for reading the actual route/schema when the detail matters — request field shapes live in the route file itself (`apps/api/src/features/<name>/routes.ts`) and response shapes in the zod contracts under `apps/api/src/contracts/` ([ADR 0067](../decisions/0067-validate-api-responses-against-zod-contracts.md)), not duplicated here, so they can't drift out of sync with this doc. Keep this file in sync when a route is added/removed/renamed or a convention below changes (see `apps/api/AGENTS.md`'s "Route handlers").

## Base & Auth

All routes are mounted under `/api`. Most require a valid session: `requireAuth` middleware reads a session cookie (set by the OAuth callback, ADR 0016) and populates `userId`/`sessionId` on the request context; an unauthenticated request gets a 401. Sessions are sliding (ADR 0016): an authenticated request near expiry renews the session and re-sends the `Set-Cookie`.

Routes that don't require a session:

- `GET /health`, `GET /` — liveness.
- `GET /auth/twitch/start`, `GET /auth/twitch/callback` — the OAuth flow itself.
- `POST /webhooks/twitch/eventsub` — called by Twitch, not a user; authenticated via HMAC signature over the raw body (ADR 0032), not a session.
- `/api/__test__/*` — test-seam routes; local dev and tests only, compiled out of preview and production builds (ADR 0045), no separate guard.
- `/api/__sandbox__/*` — sandbox routes (persona login, ADR 0046); compiled out of production builds only, no credential: a persona login can only produce one of six fixed identities, optionally with `overrides` of that persona's settings (ADR 0046). `/api/__sandbox__/helix/*` and `/api/__sandbox__/auth/*` fake the Twitch Helix and id.twitch.tv calls the app makes, answering from the persona fixtures; they are only reached when `TWITCH_API_BASE_URL`/`TWITCH_AUTH_BASE_URL` point at them (`npm run dev:sandbox`). `POST /api/__sandbox__/events` (session required, persona users only) forges a `stream.online` or `channel.update` for one of the persona's followed channels and runs it through the real event processing and notification matching, skipping only HMAC verification.

## Error Envelope (ADR 0009)

Every error response has the same shape:

```json
{ "error": { "code": "string", "message": "string", "requestId": "string" } }
```

`code` is a route-specific string (thrown via `ApiError(status, code, message)`), not an exhaustive enum kept in sync here — read the handler for the exact codes a given route can return. `404`/`405` for unknown routes/methods and `500` for unhandled errors are produced centrally in `app.ts`, not per-route.

`twitch_unavailable` is shared by every route that calls Twitch with the user's token: `502` when Twitch answers 5xx (or the token refresh does), `503` when Twitch rate limits (429), the latter forwarding `Retry-After` when Twitch sent one. It means "retry later", unlike `401 reconnect_required`, which needs a new OAuth round-trip (also returned when Twitch rejects the user's token with a 401 even after one refresh-and-retry).

## Conventions

- **Response shapes are contracts** (ADR 0067): every JSON body is a strict zod schema, handlers build it with `satisfies`, and the API tier checks status, content type and the whole body. The contracts' registry (`contracts/registry.ts`) lists every route below, except the test and sandbox routes, with its response contracts per status code (an empty entry declares, unchecked, that it has no JSON body), and a test fails when the registry and the app's routes disagree. It enforces that each route is listed, not that an empty entry is really JSON-free or that the listed statuses match the handler: the handler's `satisfies` and the API tests do that. Adding a route means adding its contract and its registry entry; the endpoint table below is the human index.
- **Idempotent create, soft-disable delete** (ADR 0029, ADR 0030): a create endpoint for a preference/subscription-like resource upserts — a repeat call with the same identity revives a soft-disabled row instead of erroring or duplicating. Response status reflects which happened: `201` for a genuinely new row, `200` when an existing (possibly disabled) row was revived/returned. A delete endpoint soft-disables (`disabled_at`) rather than removing the row, and responds `204`.
- **Notification payloads carry catalog keys, not resolved text** (ADR 0044): `NotificationJobMessage` and the push payload it produces carry `{titleKey, bodyKey, params, lang}` — the receiving client (service worker) resolves the catalog itself. This is an internal queue/push contract, not an HTTP endpoint, but it's part of the same i18n convention as the rest of the API and worth knowing if you're touching notification delivery.
- **D1 batching is an internal detail, not a contract concern** — see `apps/api/AGENTS.md`'s "D1 query limits"; it never surfaces at the HTTP layer (large `inArray` lookups are batched transparently).

## Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | no | liveness check |
| GET | `/auth/twitch/start` | no | begins the Twitch OAuth flow; sets the short-lived `HttpOnly` `oauth_state` cookie that binds the state to this browser (ADR 0017) |
| GET | `/auth/twitch/callback` | no | OAuth redirect target; creates the session, redirects to `PUBLIC_URL`. A Twitch decline redirects to `/login?error=twitch_declined`; a missing `code` or `state`, or a state that is unknown, expired or doesn't match the `oauth_state` cookie, redirects to `/login?error=invalid_state`. Both clear the cookie |
| POST | `/auth/logout` | yes | deletes the current session |
| GET | `/me` | yes | current user, including `twitch_reconnect_required` (ADR 0036) |
| PATCH | `/me/language` | yes | sets the user's language preference (ADR 0044) |
| PATCH | `/me/notifications-paused` | yes | pauses or resumes all notifications with `{ paused }`; `GET /me` exposes `notifications_paused_at` (ADR 0054) |
| POST | `/sync/follows` | yes | re-syncs the user's followed channels from Twitch and returns the same list as `GET /channels/followed`, including `category_started_at` computed in memory with the same preserve-or-null rule the deferred write applies |
| GET | `/channels/followed` | yes | the user's followed channels with current live/category state; `category_started_at` is when the current category began while live, exact or `null` for unknown (clients fall back to `started_at`) |
| GET | `/categories/search` | yes | proxies Twitch category search with the user's token; also caches each result's box art (ADR 0058) |
| GET | `/preferences` | yes | the user's active channel and global category preferences; each item carries a nullable `box_art_url` (ADR 0058); each global preference embeds its active `exclusions` (ADR 0054) |
| POST | `/preferences/channel` | yes | creates/revives a channel-scoped category preference (ADR 0029) |
| DELETE | `/preferences/channel/:id` | yes | soft-disables a channel-scoped preference |
| POST | `/preferences/global` | yes | creates/revives a global (all-channels) category preference (ADR 0029) |
| DELETE | `/preferences/global/:id` | yes | soft-disables a global preference |
| POST | `/preferences/global/:id/exclusions` | yes | excludes a followed broadcaster from that global preference: `201` new, `200` existing/revived (ADR 0054) |
| DELETE | `/preferences/global/:id/exclusions/:exclusionId` | yes | soft-disables an exclusion |
| POST | `/notifications/snooze` | yes | creates a pending 15-minute reminder for a broadcaster/category (ADR 0048) |
| GET | `/notifications/snoozes` | yes | the user's pending snooze reminders |
| GET | `/notifications/mutes` | yes | the user's active broadcaster mutes (ADR 0054) |
| POST | `/notifications/mutes` | yes | creates/revives a broadcaster mute: `201` new, `200` existing (ADR 0054) |
| DELETE | `/notifications/mutes/:id` | yes | soft-disables a broadcaster mute |
| POST | `/webhooks/twitch/eventsub` | HMAC | Twitch EventSub notification/challenge/revocation (ADR 0032) |
| GET | `/push/vapid-public-key` | yes | the VAPID public key for Web Push subscription |
| POST | `/push-subscriptions` | yes | creates/upserts a push subscription by endpoint, which must be an `https` URL (ADR 0027) |
| DELETE | `/push-subscriptions/:id` | yes | soft-revokes a push subscription |
