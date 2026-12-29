import { ChevronRight, Globe } from "lucide-react"
import { CategoryBoxArt } from "@/components/categories/category-box-art"
import { ChannelAvatar } from "@/components/channel-avatar"
import { ROW_GRID, RowList, RowText } from "@/components/list-rows"
import { cn } from "@/lib/utils"
import { useLanguage } from "@/context/language-context"
import {
  summarizeCovers,
  type ChannelAlertGroup,
} from "@/routes/alerts/alert-groups"

/** One row per channel with alerts; each opens that channel's dialog. */
export function ChannelAlertsSection({
  groups,
  onOpen,
}: {
  groups: ChannelAlertGroup[]
  onOpen: (group: ChannelAlertGroup) => void
}) {
  const { t } = useLanguage()

  return (
    <RowList data-testid="channel-alerts">
      {groups.map((group) => {
        const { covers, extra } = summarizeCovers(group.categories)
        return (
          <li
            key={group.broadcasterUserId}
            data-testid="channel-alerts-row"
            data-display-name={group.displayName}
          >
            <button
              type="button"
              onClick={() => onOpen(group)}
              className={cn(
                ROW_GRID,
                "grid-cols-[2.5rem_minmax(0,1fr)_auto_auto] hover:bg-muted",
              )}
            >
              <ChannelAvatar
                name={group.displayName}
                imageUrl={group.profileImageUrl}
                isLive={group.isLive}
              />
              <RowText
                title={group.displayName}
                subtitle={
                  group.isUnsynced
                    ? t("alerts.channel_not_synced")
                    : group.categories.map((c) => c.categoryName).join(", ")
                }
              />
              <span className="flex items-center gap-1">
                {covers.map((category) => (
                  <span key={category.preferenceId} className="relative">
                    <CategoryBoxArt
                      boxArtUrl={category.boxArtUrl}
                      name={category.categoryName}
                      size="cover"
                    />
                    {category.alsoGlobal && (
                      <span
                        data-testid="also-global-badge"
                        title={t("alerts.also_in_all_channels")}
                        className="absolute -right-1 -bottom-1 rounded-full bg-background p-0.5"
                      >
                        <Globe
                          aria-label={t("alerts.also_in_all_channels")}
                          className="size-2.5 text-primary"
                        />
                      </span>
                    )}
                  </span>
                ))}
                {extra > 0 && (
                  <span className="pl-0.5 text-xs text-muted-foreground">
                    +{extra}
                  </span>
                )}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />
            </button>
          </li>
        )
      })}
    </RowList>
  )
}
