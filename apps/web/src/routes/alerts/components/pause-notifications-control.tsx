import { BellOffIcon, BellRingIcon } from "lucide-react"
import { useAuth } from "@/context/auth-context"
import { useLanguage } from "@/context/language-context"
import { useSetNotificationsPaused } from "@/hooks/use-notifications"
import { cn } from "@/lib/utils"

function useNotificationsPaused() {
  const { user } = useAuth()
  return user?.notifications_paused_at != null
}

/** Header switch that pauses all notifications; amber while paused (ADR 0054). */
export function PauseButton() {
  const { t } = useLanguage()
  const setPaused = useSetNotificationsPaused()
  const paused = useNotificationsPaused()
  const Icon = paused ? BellOffIcon : BellRingIcon

  return (
    <button
      type="button"
      role="switch"
      aria-checked={paused}
      aria-label={t("alerts.pause_label")}
      disabled={setPaused.isPending}
      onClick={() => setPaused.mutate(!paused)}
      className={cn(
        "flex h-11 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors disabled:opacity-60",
        paused
          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
          : "bg-muted text-foreground",
      )}
    >
      <Icon aria-hidden="true" data-testid="pause-icon" className="size-4" />
      {paused ? t("alerts.paused_short") : t("alerts.pause_short")}
    </button>
  )
}

/**
 * Strip docked just above the tab bar while paused. It is the last child of a
 * min-height-100% column and sticky, so it reaches the bottom on short pages
 * and takes no space above the list.
 */
export function PauseStrip() {
  const { t } = useLanguage()
  const setPaused = useSetNotificationsPaused()

  if (!useNotificationsPaused()) return null

  return (
    <div
      role="status"
      data-testid="pause-strip"
      className="sticky bottom-0 z-10 flex items-center gap-3 bg-amber-100 py-2 pr-2 pl-4 text-foreground dark:bg-[#33260f]"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t("alerts.paused_title")}</p>
        <p
          data-testid="pause-description"
          className="text-[13px] text-muted-foreground"
        >
          {t("alerts.pause_description")}
        </p>
      </div>
      <button
        type="button"
        disabled={setPaused.isPending}
        onClick={() => setPaused.mutate(false)}
        className="h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-amber-700 disabled:opacity-60 dark:text-amber-400"
      >
        {t("alerts.resume")}
      </button>
    </div>
  )
}
