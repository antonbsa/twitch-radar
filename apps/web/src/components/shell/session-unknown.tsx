import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/auth-context"
import { useLanguage } from "@/context/language-context"

// Last resort when the catalog didn't load (it is fetched at runtime and fails
// together with /me when offline); ADR 0044.
const FALLBACK_MESSAGE =
  "Could not reach Twitch Radar. Check your connection and try again."
const FALLBACK_RETRY = "Try again"

/** Full-screen state for a /me failure that isn't a 401: the session may still be valid. */
export function SessionUnknown() {
  const { t, tRaw } = useLanguage()
  const { refetch } = useAuth()
  const text = (key: string, fallback: string) =>
    tRaw(key) === key ? fallback : t(key)
  return (
    <div
      role="alert"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <p className="text-sm text-muted-foreground">
        {text("session.unknown_message", FALLBACK_MESSAGE)}
      </p>
      <Button onClick={refetch}>{text("session.retry", FALLBACK_RETRY)}</Button>
    </div>
  )
}
