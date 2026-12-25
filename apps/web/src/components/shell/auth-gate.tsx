import type { ReactNode } from "react"
import { Navigate } from "react-router"
import { useAuth } from "@/context/auth-context"
import { SessionUnknown } from "@/components/shell/session-unknown"
import { FullScreenLoader } from "@/components/shell/full-screen-loader"

interface AuthGateProps {
  when: "authenticated" | "guest"
  redirectTo: string
  children: ReactNode
}

export function AuthGate({ when, redirectTo, children }: AuthGateProps) {
  const { isAuthenticated, isLoading, sessionUnknown } = useAuth()

  if (isLoading) return <FullScreenLoader />

  if (sessionUnknown) return <SessionUnknown />

  const blocked = when === "authenticated" ? !isAuthenticated : isAuthenticated
  if (blocked) return <Navigate to={redirectTo} replace />

  return <>{children}</>
}
