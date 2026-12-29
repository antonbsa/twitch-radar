import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { CategoryBoxArt } from "@/components/categories/category-box-art"
import { ROW_GRID, RowList, RowText } from "@/components/list-rows"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/context/language-context"
import {
  GLOBAL_ALERTS_COLLAPSED_COUNT,
  countListedExclusions,
  visibleGlobalPreferences,
} from "@/routes/alerts/alert-groups"
import type { FollowedChannel } from "@/types/channel"
import type { GlobalPreference } from "@/types/preference"

interface GlobalAlertsSectionProps {
  preferences: GlobalPreference[]
  /** Undefined until the followed channels load; the exception count waits for them. */
  channels: FollowedChannel[] | undefined
  onOpen: (preference: GlobalPreference) => void
}

/** The "All channels" alerts as one aligned list; each row opens its category dialog. */
export function GlobalAlertsSection({
  preferences,
  channels,
  onOpen,
}: GlobalAlertsSectionProps) {
  const { t } = useLanguage()
  const [showAll, setShowAll] = useState(false)

  if (preferences.length === 0) {
    return (
      <p className="px-4 py-3 text-sm text-muted-foreground">
        {t("alerts.empty")}
      </p>
    )
  }

  function exceptionsText(preference: GlobalPreference) {
    if (!channels) return undefined
    const count = countListedExclusions(preference, channels)
    if (count === 0) return t("alerts.exceptions_none")
    return t(
      count === 1 ? "alerts.exceptions_one" : "alerts.exceptions_other",
      { count: String(count) },
    )
  }

  return (
    <>
      <RowList data-testid="global-alerts">
        {visibleGlobalPreferences(preferences, showAll).map((pref) => (
          <li key={pref.id} data-category-name={pref.category_name}>
            <button
              type="button"
              onClick={() => onOpen(pref)}
              className={cn(ROW_GRID, "hover:bg-muted")}
            >
              <CategoryBoxArt
                boxArtUrl={pref.box_art_url}
                name={pref.category_name}
              />
              <RowText
                title={pref.category_name}
                subtitle={exceptionsText(pref)}
              />
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
            </button>
          </li>
        ))}
      </RowList>
      {preferences.length > GLOBAL_ALERTS_COLLAPSED_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mx-4 flex h-11 items-center text-sm font-medium text-primary"
        >
          {showAll
            ? t("alerts.show_fewer")
            : t("alerts.show_all", { count: String(preferences.length) })}
        </button>
      )}
    </>
  )
}
