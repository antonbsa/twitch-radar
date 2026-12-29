import { useMemo, useState } from "react"
import { PageHeader } from "@/components/page-header"
import { AsyncSection } from "@/components/async-section"
import { SearchField } from "@/components/search-field"
import {
  ChannelPreferencesDialog,
  channelDialogTarget,
  type ChannelDialogTarget,
} from "@/components/channel-preferences-dialog"
import { AddChannelDialog } from "@/routes/alerts/components/add-channel-dialog"
import { AddGlobalCategoryDialog } from "@/routes/alerts/components/add-global-category-dialog"
import { AlertRowSkeleton } from "@/routes/alerts/components/alert-row-skeleton"
import { ChannelAlertsSection } from "@/routes/alerts/components/channel-alerts-section"
import { GlobalAlertsSection } from "@/routes/alerts/components/global-alerts-section"
import { GlobalExclusionsDialog } from "@/routes/alerts/components/global-exclusions-dialog"
import { MutedChannelsSection } from "@/routes/alerts/components/muted-channels-section"
import {
  PauseButton,
  PauseStrip,
} from "@/routes/alerts/components/pause-notifications-control"
import { SectionHeading } from "@/routes/alerts/components/section-heading"
import { useAuth } from "@/context/auth-context"
import { useLanguage } from "@/context/language-context"
import { useFollowedChannels } from "@/hooks/use-channels"
import {
  buildChannelAlertGroups,
  filterChannelAlertGroups,
} from "@/routes/alerts/alert-groups"
import { useAlertMatcher, usePreferences } from "@/hooks/use-preferences"

export function AlertsPage() {
  const { data: preferences, isLoading, isError } = usePreferences()
  const {
    data: channels,
    isLoading: isChannelsLoading,
    isError: isChannelsError,
  } = useFollowedChannels()
  const { reconnectRequired } = useAuth()
  const { t } = useLanguage()
  const [addGlobalOpen, setAddGlobalOpen] = useState(false)
  const [addChannelOpen, setAddChannelOpen] = useState(false)
  const [exclusionsPreferenceId, setExclusionsPreferenceId] = useState<
    string | null
  >(null)
  const [channelSearch, setChannelSearch] = useState("")
  const [configuringChannel, setConfiguringChannel] =
    useState<ChannelDialogTarget | null>(null)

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

  return (
    // The pause strip is this column's last child, so a short page still
    // docks it above the tab bar.
    <div className="flex min-h-full flex-col">
      <div className="flex-1 pb-4">
        <PageHeader title={t("alerts.title")} actions={<PauseButton />} />

        <SectionHeading
          title={t("alerts.global_title")}
          addText={t("alerts.add")}
          addLabel={t("alerts.add_global_category_aria")}
          onAdd={() => setAddGlobalOpen(true)}
        />

        <AsyncSection
          isLoading={isLoading}
          isError={isError}
          skeleton={[0, 1].map((i) => (
            <AlertRowSkeleton key={i} />
          ))}
          errorMessage={t("alerts.load_error")}
        >
          <GlobalAlertsSection
            preferences={globalPreferences}
            channels={
              isChannelsLoading || isChannelsError ? undefined : channels
            }
            onOpen={(pref) => setExclusionsPreferenceId(pref.id)}
          />
        </AsyncSection>

        <SectionHeading
          title={t("alerts.per_channel_title")}
          addText={t("alerts.add")}
          addLabel={t("alerts.add_channel")}
          onAdd={
            channelSectionReady ? () => setAddChannelOpen(true) : undefined
          }
        />

        {channelSectionReady && groups.length > 0 && (
          <SearchField
            value={channelSearch}
            onChange={setChannelSearch}
            placeholder={t("alerts.channel_search_placeholder")}
            ariaLabel={t("alerts.channel_search_aria")}
            clearLabel={t("alerts.clear_channel_search_aria")}
            className="mx-4 mb-1"
          />
        )}

        {channelSectionLoading &&
          [0, 1].map((i) => <AlertRowSkeleton key={i} round />)}

        {!channelSectionLoading &&
          channelSectionError &&
          !reconnectRequired &&
          !isError && (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              {t("alerts.load_error")}
            </p>
          )}

        {channelSectionReady && groups.length === 0 && (
          <p className="px-4 py-3 text-sm text-muted-foreground">
            {t("alerts.channel_empty")}
          </p>
        )}

        {channelSectionReady &&
          groups.length > 0 &&
          filteredGroups.length === 0 && (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              {t("alerts.no_channel_matches")}
            </p>
          )}

        {channelSectionReady && (
          <ChannelAlertsSection
            groups={filteredGroups}
            onOpen={setConfiguringChannel}
          />
        )}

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
        channel={configuringChannel}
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
          setConfiguringChannel(channelDialogTarget(channel))
        }}
      />
    </div>
  )
}
