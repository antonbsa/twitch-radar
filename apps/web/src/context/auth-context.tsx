import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useLanguage } from "@/context/language-context"
import { api } from "@/lib/api"
import { ApiRequestError } from "@/lib/errors"
import type { User } from "@/types/user"

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  // True when /me failed for a reason other than 401 (offline, 5xx)
  // and no user is loaded: the session may still be valid, so consumers must
  // not treat it as logged out. Recovery runs through `refetch`.
  sessionUnknown: boolean
  // Unified "user must reconnect via Twitch OAuth" signal (issue #37). True
  // when either the `/me` payload flags a dead refresh token
  // (user.twitch_reconnect_required) or a session-aware mutation hit a 401
  // (markReconnectRequired). Consumers should read this single value instead
  // of tracking the two triggers separately.
  reconnectRequired: boolean
  refetch: () => Promise<void>
  logout: () => Promise<void>
  markReconnectRequired: () => void
  // Keeps `user.last_follow_sync_at` current after a client-triggered sync,
  // since /me is only fetched on load and the auto-sync staleness check
  // (issue #88) reads it on every resume.
  markFollowsSynced: (syncedAt: string) => void
  // Keeps `user.notifications_paused_at` current after a pause/resume, for the
  // same reason: /me is only fetched on load.
  markNotificationsPaused: (pausedAt: string | null) => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  // Only the latest /me request may apply its result, so a slow stale
  // response can't overwrite a newer one.
  const latestRequest = useRef(0)
  const failedBefore = useRef(false)
  const { reloadCatalog } = useLanguage()
  // Set by a session-aware mutation's onError (401). Cleared whenever a
  // fresh /me response comes in, since that response is the source of truth
  // for whether reconnecting is still required.
  const [mutationReconnectRequired, setMutationReconnectRequired] =
    useState(false)

  const refetch = useCallback(async () => {
    const requestId = ++latestRequest.current
    setIsLoading(true)
    try {
      const { data } = await api.get<{ data: User }>("/me")
      if (requestId !== latestRequest.current) return
      setUser(data)
      setLoadFailed(false)
      setMutationReconnectRequired(false)
    } catch (err) {
      if (requestId !== latestRequest.current) return
      if (err instanceof ApiRequestError && err.status === 401) {
        setUser(null)
        setLoadFailed(false)
      } else {
        if (import.meta.env.DEV) console.error("Failed to load session", err)
        // Keep an already-loaded user: a transient failure isn't a logout.
        setLoadFailed(true)
        failedBefore.current = true
        return
      }
    } finally {
      if (requestId === latestRequest.current) setIsLoading(false)
    }
    // The catalog request usually failed together with /me, leaving raw keys
    // (or the English fallback) on screen.
    if (failedBefore.current) {
      failedBefore.current = false
      reloadCatalog()
    }
  }, [reloadCatalog])

  const sessionUnknown = loadFailed && user === null
  const recoverable = user === null && (isLoading || loadFailed)

  useEffect(() => {
    refetch()
  }, [refetch])

  // Attached while no user is loaded and the session is loading or unknown,
  // never for a signed-out (401) or loaded one. A new request supersedes any
  // pending one, so a trigger fired mid-request isn't lost.
  useEffect(() => {
    if (!recoverable) return
    const onVisible = () => {
      if (document.visibilityState === "visible") refetch()
    }
    window.addEventListener("online", refetch)
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.removeEventListener("online", refetch)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [recoverable, refetch])

  const logout = useCallback(async () => {
    await api.post("/auth/logout")
    setUser(null)
    setLoadFailed(false)
    setMutationReconnectRequired(false)
  }, [])

  const markReconnectRequired = useCallback(() => {
    setMutationReconnectRequired(true)
  }, [])

  const markFollowsSynced = useCallback((syncedAt: string) => {
    setUser((current) =>
      current ? { ...current, last_follow_sync_at: syncedAt } : current,
    )
  }, [])

  const markNotificationsPaused = useCallback((pausedAt: string | null) => {
    setUser((current) =>
      current ? { ...current, notifications_paused_at: pausedAt } : current,
    )
  }, [])

  const reconnectRequired = useMemo(
    () =>
      mutationReconnectRequired || (user?.twitch_reconnect_required ?? false),
    [mutationReconnectRequired, user],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null,
      sessionUnknown,
      reconnectRequired,
      refetch,
      logout,
      markReconnectRequired,
      markFollowsSynced,
      markNotificationsPaused,
    }),
    [
      user,
      isLoading,
      sessionUnknown,
      reconnectRequired,
      refetch,
      logout,
      markReconnectRequired,
      markFollowsSynced,
      markNotificationsPaused,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
