import { useMemo, useState } from "react"
import { Plus } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/page-header"
import { AsyncSection } from "@/components/async-section"
import { AddChannelDialog } from "@/routes/alerts/components/add-channel-dialog"
import { AddGlobalCategoryDialog } from "@/routes/alerts/components/add-global-category-dialog"
import { ChannelAlertsCard } from "@/routes/alerts/components/channel-alerts-card"
import { ChannelRowSkeleton } from "@/components/channel-row-skeleton"
import {
  ChannelPreferencesDialog,
  channelDialogTarget,
} from "@/components/channel-preferences-dialog"
import { MutedChannelsSection } from "@/routes/alerts/components/muted-channels-section"
import {
  PauseButton,
  PauseStrip,
} from "@/routes/alerts/components/pause-notifications-control"
import { GlobalExclusionsDialog } from "@/routes/alerts/components/global-exclusions-dialog"
import { GlobalAlertsCard } from "@/routes/alerts/components/global-alerts-card"
import { SearchField } from "@/components/search-field"
import { useAuth } from "@/context/auth-context"
import { useLanguage } from "@/context/language-context"
import { useArmedRemoval } from "@/hooks/use-armed-removal"
import { useFollowedChannels } from "@/hooks/use-channels"
import {
  buildChannelAlertGroups,
  filterChannelAlertGroups,
} from "@/routes/alerts/alert-groups"
import {
  useAlertMatcher,
  usePreferences,
  useRemoveChannelPreference,
  useRemoveGlobalPreference,
} from "@/hooks/use-preferences"
import type { FollowedChannel } from "@/types/channel"

export function AlertsPage() {
  const { data: preferences, isLoading, isError } = usePreferences()
  const {
    data: channels,
    isLoading: isChannelsLoading,
    isError: isChannelsError,
  } = useFollowedChannels()
  const { reconnectRequired } = useAuth()
  const { t } = useLanguage()
  const removeGlobalPreference = useRemoveGlobalPreference()
  const removeChannelPreference = useRemoveChannelPreference()
  const [addGlobalOpen, setAddGlobalOpen] = useState(false)
  const [addChannelOpen, setAddChannelOpen] = useState(false)
  const [exclusionsPreferenceId, setExclusionsPreferenceId] = useState<
    string | null
  >(null)
  const [channelSearch, setChannelSearch] = useState("")
  const [configuringChannel, setConfiguringChannel] =
    useState<FollowedChannel | null>(null)
  const { armedId: armedChipId, arm: armChip } = useArmedRemoval()

  const matcher = useAlertMatcher()
  const globalPreferences = useMemo(
    () => preferences?.global ?? [],
    [preferences?.global],
  )
  const channelPreferences = useMemo(
    () => preferences?.channel ?? [],
    [preferences?.channel],
  )

  const groups = useMemo(
    () =>
      buildChannelAlertGroups(
        channelPreferences,
        channels ?? [],
        matcher.coversGlobally,
      ),
    [channelPreferences, channels, matcher.coversGlobally],
  )

  const filteredGroups = useMemo(
    () => filterChannelAlertGroups(groups, channelSearch),
    [groups, channelSearch],
  )

  // The per-channel section needs both preferences and the followed-channel
  // list (to resolve display names), so it waits on and reports errors
  // from both.
  const channelSectionLoading = isLoading || isChannelsLoading
  const channelSectionError = isError || isChannelsError
  const channelSectionReady = !channelSectionLoading && !channelSectionError

  function openChannelSheet(broadcasterUserId: string) {
    const channel = (channels ?? []).find(
      (c) => c.broadcaster_user_id === broadcasterUserId,
    )
    if (channel) setConfiguringChannel(channel)
  }

  return (
    // The pause strip is this column's last child, so a short page still
    // docks it above the tab bar.
    <div className="flex min-h-full flex-col">
      <div className="flex-1 pb-4">
        <PageHeader title={t("alerts.title")} actions={<PauseButton />} />

        <h2 className="px-4 pt-1 pb-2 text-base font-semibold text-muted-foreground">
          {t("alerts.global_title")}
        </h2>

        <AsyncSection
          isLoading={isLoading}
          isError={isError}
          skeleton={
            <div className="px-4">
              <Skeleton className="h-20 w-full" />
            </div>
          }
          errorMessage={t("alerts.load_error")}
        >
          <GlobalAlertsCard
            preferences={globalPreferences}
            onAdd={() => setAddGlobalOpen(true)}
            onRemove={(pref) =>
              removeGlobalPreference.mutate({
                id: pref.id,
                categoryName: pref.category_name,
              })
            }
            onEditExclusions={(pref) => setExclusionsPreferenceId(pref.id)}
            armedChipId={armedChipId}
            onArmChip={armChip}
          />
        </AsyncSection>

        <div className="flex items-center justify-between gap-2 px-4 pt-6 pb-2">
          <h2 className="text-base font-semibold text-muted-foreground">
            {t("alerts.per_channel_title")}
          </h2>

          <div className="flex items-center gap-2">
            {channelSectionReady && groups.length > 0 && (
              <SearchField
                value={channelSearch}
                onChange={setChannelSearch}
                placeholder={t("alerts.channel_search_placeholder")}
                ariaLabel={t("alerts.channel_search_aria")}
                clearLabel={t("alerts.clear_channel_search_aria")}
                // Fixed width rather than flex-1: this row doesn't need the
                // search to claim the whole line.
                className="w-36 sm:w-48"
              />
            )}

            {channelSectionReady && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => setAddChannelOpen(true)}
                aria-label={t("alerts.add_channel")}
                className="shrink-0"
              >
                <Plus className="size-5" />
              </Button>
            )}
          </div>
        </div>

        {channelSectionLoading &&
          [0, 1].map((i) => (
            <div
              key={i}
              className="mx-4 mb-2 rounded-lg border border-border bg-card"
            >
              <ChannelRowSkeleton />
            </div>
          ))}

        {!channelSectionLoading &&
          channelSectionError &&
          !reconnectRequired &&
          !isError && (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              {t("alerts.load_error")}
            </p>
          )}

        {channelSectionReady && groups.length === 0 && (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            {t("alerts.channel_empty")}
          </p>
        )}

        {channelSectionReady &&
          groups.length > 0 &&
          filteredGroups.length === 0 && (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              {t("alerts.no_channel_matches")}
            </p>
          )}

        {channelSectionReady &&
          filteredGroups.map((group) => (
            <ChannelAlertsCard
              key={group.broadcasterUserId}
              group={group}
              onAdd={openChannelSheet}
              onRemove={(category) =>
                removeChannelPreference.mutate({
                  id: category.preferenceId,
                  channelName: group.displayName,
                  categoryName: category.categoryName,
                })
              }
              armedChipId={armedChipId}
              onArmChip={armChip}
            />
          ))}

        <MutedChannelsSection channels={channels ?? []} />
      </div>

      <PauseStrip />

      <GlobalExclusionsDialog
        // Looked up by id so the open dialog follows the refreshed preference.
        preference={
          globalPreferences.find(
            (pref) => pref.id === exclusionsPreferenceId,
          ) ?? null
        }
        onOpenChange={(open) => {
          if (!open) setExclusionsPreferenceId(null)
        }}
        channels={channels ?? []}
      />

      <AddGlobalCategoryDialog
        open={addGlobalOpen}
        onOpenChange={setAddGlobalOpen}
        disabledCategoryIds={globalPreferences.map((pref) => pref.category_id)}
      />

      <ChannelPreferencesDialog
        channel={configuringChannel && channelDialogTarget(configuringChannel)}
        onOpenChange={(open) => {
          if (!open) setConfiguringChannel(null)
        }}
      />

      <AddChannelDialog
        open={addChannelOpen}
        onOpenChange={setAddChannelOpen}
        channels={channels ?? []}
        onSelect={(channel) => {
          setAddChannelOpen(false)
          setConfiguringChannel(channel)
        }}
      />
    </div>
  )
}
