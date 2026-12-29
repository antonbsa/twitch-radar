import { Globe } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { CategoryBoxArt } from "@/components/categories/category-box-art"
import { CategorySearchList } from "@/components/categories/category-search-list"
import { ChannelAvatar } from "@/components/channel-avatar"
import { ROW_GRID, RowList, RowText } from "@/components/list-rows"
import { RemoveControl, removableRowClass } from "@/components/remove-control"
import { useLanguage } from "@/context/language-context"
import { useArmedRemoval } from "@/hooks/use-armed-removal"
import {
  isOptimisticExclusion,
  useAddChannelPreference,
  useAddGlobalPreferenceExclusion,
  useAlertMatcher,
  useIsExclusionPending,
  usePreferences,
  useRemoveChannelPreference,
  useRemoveGlobalPreferenceExclusion,
} from "@/hooks/use-preferences"
import { usePushNotifications } from "@/hooks/use-push-notifications"
import {
  channelGlobalAlerts,
  type ChannelGlobalAlert,
  type ChannelGlobalState,
} from "@/lib/channel-global-alerts"
import { showEnablePushToast } from "@/lib/push-toast"
import { cn } from "@/lib/utils"
import type { FollowedChannel } from "@/types/channel"

/** What the dialog needs to know about a channel; an unsynced one has no follow record. */
export interface ChannelDialogTarget {
  broadcasterUserId: string
  displayName: string
  profileImageUrl: string | null
  isLive: boolean
  /** Absent from the synced follows: alerts can be removed, nothing can be added. */
  isUnsynced: boolean
}

export function channelDialogTarget(
  channel: FollowedChannel,
): ChannelDialogTarget {
  return {
    broadcasterUserId: channel.broadcaster_user_id,
    displayName: channel.broadcaster_display_name,
    profileImageUrl: channel.broadcaster_profile_image_url,
    isLive: channel.is_live,
    isUnsynced: false,
  }
}

interface ChannelPreferencesDialogProps {
  channel: ChannelDialogTarget | null
  onOpenChange: (open: boolean) => void
}

/**
 * A channel's own alerts (removable, searchable) and, for each global alert,
 * a switch that excludes or re-includes this channel (ADR 0054). Exclusions
 * never affect the channel's own alerts.
 */
export function ChannelPreferencesDialog({
  channel,
  onOpenChange,
}: ChannelPreferencesDialogProps) {
  const { data: preferences, isLoading } = usePreferences()
  const { t } = useLanguage()
  const addPreference = useAddChannelPreference()
  const removePreference = useRemoveChannelPreference()
  const { armedId, arm, disarm } = useArmedRemoval()
  const push = usePushNotifications()
  const matcher = useAlertMatcher()

  function handlePreferenceAdded() {
    showEnablePushToast({ status: push.status, enable: push.enable, t })
  }

  const savedForChannel = channel
    ? (preferences?.channel ?? [])
        .filter(
          (pref) => pref.broadcaster_user_id === channel.broadcasterUserId,
        )
        .sort((a, b) =>
          a.category_name.localeCompare(b.category_name, undefined, {
            sensitivity: "base",
          }),
        )
    : []

  const globalAlerts =
    channel && !channel.isUnsynced
      ? channelGlobalAlerts(
          preferences?.global ?? [],
          preferences?.channel ?? [],
          channel.broadcasterUserId,
          matcher.isMuted(channel.broadcasterUserId),
        )
      : []

  const globalCategoryIds = globalAlerts
    .filter(
      (alert) =>
        channel &&
        matcher.coversGlobally(
          channel.broadcasterUserId,
          alert.preference.category_id,
        ),
    )
    .map((alert) => alert.preference.category_id)

  return (
    <Dialog
      open={channel !== null}
      onOpenChange={(open) => {
        if (!open) disarm()
        onOpenChange(open)
      }}
    >
      <DialogContent fullScreen data-testid="channel-dialog">
        <DialogHeader className="min-h-14 justify-center px-4 pr-14">
          <div className="flex items-center gap-3">
            {channel && (
              <ChannelAvatar
                name={channel.displayName}
                imageUrl={channel.profileImageUrl}
                isLive={channel.isLive}
              />
            )}
            <DialogTitle className="truncate">
              {channel?.displayName}
            </DialogTitle>
          </div>
          <DialogDescription className="sr-only">
            {t("channel_preferences.description")}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <section>
            <h3 className="px-4 pb-1 text-[15px] font-semibold">
              {t("channel_preferences.saved_for_channel")}
            </h3>
            {isLoading ? (
              <Skeleton className="mx-4 mt-2 h-14" />
            ) : savedForChannel.length === 0 ? (
              <p className="px-4 pt-1 text-sm text-muted-foreground">
                {t("channel_preferences.no_preferences")}
              </p>
            ) : (
              <RowList data-testid="channel-own-alerts">
                {savedForChannel.map((pref) => (
                  <li
                    key={pref.id}
                    data-category-name={pref.category_name}
                    className={removableRowClass(armedId === pref.id)}
                  >
                    <div className={ROW_GRID}>
                      <CategoryBoxArt
                        boxArtUrl={pref.box_art_url}
                        name={pref.category_name}
                      />
                      <RowText
                        title={pref.category_name}
                        subtitle={
                          channel &&
                          matcher.coversGlobally(
                            channel.broadcasterUserId,
                            pref.category_id,
                          ) && (
                            <span className="flex items-center gap-1.5">
                              <Globe
                                aria-hidden="true"
                                className="size-3 shrink-0 text-primary"
                              />
                              <span className="truncate">
                                {t("alerts.also_in_all_channels")}
                              </span>
                            </span>
                          )
                        }
                      />
                      <RemoveControl
                        armed={armedId === pref.id}
                        onArm={() => arm(pref.id)}
                        onRemove={() =>
                          removePreference.mutate({
                            id: pref.id,
                            // Rows only render while a channel is set.
                            channelName: channel?.displayName ?? "",
                            categoryName: pref.category_name,
                          })
                        }
                        label={t("channel_preferences.remove_aria", {
                          category: pref.category_name,
                        })}
                      />
                    </div>
                  </li>
                ))}
              </RowList>
            )}
          </section>

          {channel && !channel.isUnsynced && (
            <div className="px-4">
              <CategorySearchList
                disabledCategoryIds={savedForChannel.map(
                  (pref) => pref.category_id,
                )}
                globalCategoryIds={globalCategoryIds}
                autoFocus={false}
                placeholder={t("channel_preferences.add_category_placeholder")}
                onSelect={(category) =>
                  addPreference.mutate(
                    {
                      broadcasterUserId: channel.broadcasterUserId,
                      channelName: channel.displayName,
                      category,
                    },
                    { onSuccess: handlePreferenceAdded },
                  )
                }
              />
            </div>
          )}

          {channel && globalAlerts.length > 0 && (
            <section data-testid="channel-global-alerts">
              <h3 className="px-4 text-[15px] font-semibold">
                {t("channel_preferences.from_all_channels")}
              </h3>
              <p className="px-4 pt-0.5 pb-1 text-sm text-muted-foreground">
                {t("channel_preferences.from_all_channels_hint", {
                  channel: channel.displayName,
                })}
              </p>
              <RowList>
                {globalAlerts.map((alert) => (
                  <GlobalAlertSwitchRow
                    key={alert.preference.id}
                    alert={alert}
                    broadcasterUserId={channel.broadcasterUserId}
                  />
                ))}
              </RowList>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

const STATE_TEXT_KEY: Record<ChannelGlobalState, string> = {
  notifies: "channel_preferences.state_notifies",
  excluded: "channel_preferences.state_excluded",
  own_alert: "channel_preferences.state_own_alert",
  muted: "channel_preferences.state_channel_muted",
}

/** One global alert with the switch that excludes or re-includes the channel. */
function GlobalAlertSwitchRow({
  alert,
  broadcasterUserId,
}: {
  alert: ChannelGlobalAlert
  broadcasterUserId: string
}) {
  const { t } = useLanguage()
  const addExclusion = useAddGlobalPreferenceExclusion()
  const removeExclusion = useRemoveGlobalPreferenceExclusion()
  const { preference, exclusion, state } = alert
  const requestPending = useIsExclusionPending(preference.id, broadcasterUserId)
  // An unconfirmed exclusion has no real id to delete yet.
  const busy =
    requestPending ||
    (exclusion !== null && isOptimisticExclusion(exclusion.id))
  const nameId = `global-switch-${preference.id}`

  function toggle(notifies: boolean) {
    if (busy) return
    if (notifies) {
      if (exclusion)
        removeExclusion.mutate({
          preferenceId: preference.id,
          exclusionId: exclusion.id,
          broadcasterUserId,
        })
      return
    }
    addExclusion.mutate({ preferenceId: preference.id, broadcasterUserId })
  }

  return (
    <li data-category-name={preference.category_name}>
      <div className={ROW_GRID}>
        <CategoryBoxArt
          boxArtUrl={preference.box_art_url}
          name={preference.category_name}
        />
        <RowText
          title={<span id={nameId}>{preference.category_name}</span>}
          subtitle={t(STATE_TEXT_KEY[state])}
          subtitleClassName={cn(
            state === "own_alert" && "text-amber-600 dark:text-amber-400",
          )}
        />
        {/* aria-disabled, not disabled: a disabled button drops keyboard
            focus. The dimming waits 300ms so a fast response never flashes. */}
        <Switch
          aria-labelledby={nameId}
          aria-disabled={busy || undefined}
          checked={exclusion === null}
          onCheckedChange={toggle}
          className={cn(
            "after:-inset-y-3.5",
            busy && "opacity-50 transition-opacity delay-300 duration-150",
          )}
        />
      </div>
    </li>
  )
}
