import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { PlusIcon, Trash2Icon, XIcon } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { CategoryBoxArt } from "@/components/categories/category-box-art"
import { ChannelAvatar } from "@/components/channel-avatar"
import { ROW_GRID, RowList, RowText } from "@/components/list-rows"
import { SearchField } from "@/components/search-field"
import { useLanguage } from "@/context/language-context"
import { useArmedRemoval } from "@/hooks/use-armed-removal"
import {
  isOptimisticExclusion,
  useAddGlobalPreferenceExclusion,
  useRemoveGlobalPreference,
  useRemoveGlobalPreferenceExclusion,
} from "@/hooks/use-preferences"
import { cn } from "@/lib/utils"
import type { FollowedChannel } from "@/types/channel"
import type { GlobalPreference } from "@/types/preference"

interface GlobalExclusionsDialogProps {
  /** The global preference being edited; the dialog is open while it is set. */
  preference: GlobalPreference | null
  onOpenChange: (open: boolean) => void
  channels: FollowedChannel[]
}

const REMOVE_ALERT_ID = "remove-alert"

/** A tappable channel row (avatar, name, trailing icon) spanning the full width. */
function ChannelRowButton({
  channel,
  icon,
  label,
  disabled,
  onClick,
}: {
  channel: FollowedChannel
  icon: ReactNode
  label: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        ROW_GRID,
        "grid-cols-[2.5rem_minmax(0,1fr)_1.5rem] hover:bg-muted disabled:opacity-50",
      )}
    >
      <ChannelAvatar
        name={channel.broadcaster_display_name}
        imageUrl={channel.broadcaster_profile_image_url}
        isLive={channel.is_live}
      />
      <RowText title={channel.broadcaster_display_name} />
      {icon}
    </button>
  )
}

/**
 * Lists a global preference's excluded channels (each removable) and adds one
 * from the followed channels (ADR 0054). An exclusion for a broadcaster the
 * user no longer follows stays stored but is not listed here.
 */
export function GlobalExclusionsDialog({
  preference,
  onOpenChange,
  channels,
}: GlobalExclusionsDialogProps) {
  const [query, setQuery] = useState("")
  const [removingId, setRemovingId] = useState<string | null>(null)
  const { t } = useLanguage()
  const addExclusion = useAddGlobalPreferenceExclusion()
  const removeExclusion = useRemoveGlobalPreferenceExclusion()
  const removePreference = useRemoveGlobalPreference()
  const { armedId, arm, disarm } = useArmedRemoval()
  const removeArmed = armedId === REMOVE_ALERT_ID

  // Whatever closes the dialog (including a finished removal), the next
  // preference opens with an empty search.
  const [shownId, setShownId] = useState(preference?.id)
  if (preference?.id !== shownId) {
    setShownId(preference?.id)
    setQuery("")
  }

  // A slow removal must only close the dialog it was started from.
  const openIdRef = useRef(preference?.id)
  useEffect(() => {
    openIdRef.current = preference?.id
  }, [preference?.id])

  const { excluded, candidates } = useMemo(() => {
    const exclusionByBroadcaster = new Map(
      (preference?.exclusions ?? []).map((e) => [e.broadcaster_user_id, e]),
    )
    const byName = (a: FollowedChannel, b: FollowedChannel) =>
      a.broadcaster_display_name.localeCompare(
        b.broadcaster_display_name,
        undefined,
        { sensitivity: "base" },
      )
    const needle = query.trim().toLowerCase()
    return {
      excluded: channels
        .filter((c) => exclusionByBroadcaster.has(c.broadcaster_user_id))
        .sort(byName)
        .map((channel) => ({
          channel,
          exclusionId: exclusionByBroadcaster.get(channel.broadcaster_user_id)!
            .id,
        })),
      candidates: channels
        .filter(
          (c) =>
            !exclusionByBroadcaster.has(c.broadcaster_user_id) &&
            c.broadcaster_display_name.toLowerCase().includes(needle),
        )
        .sort(byName),
    }
  }, [channels, preference?.exclusions, query])

  return (
    <Dialog
      open={preference !== null}
      onOpenChange={(open) => {
        if (!open) {
          setQuery("")
          disarm()
        }
        onOpenChange(open)
      }}
    >
      <DialogContent fullScreen data-testid="exclusions-dialog">
        <DialogHeader className="min-h-[4.5rem] justify-center px-4 pr-14">
          <div className="flex items-center gap-3">
            <CategoryBoxArt
              boxArtUrl={preference?.box_art_url}
              name={preference?.category_name ?? ""}
            />
            <DialogTitle>{preference?.category_name}</DialogTitle>
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <DialogDescription className="px-4">
            {t("exclusions.description")}
          </DialogDescription>
          <section>
            <h3 className="px-4 pb-1 text-[15px] font-semibold">
              {t("exclusions.excluded_title")}
            </h3>
            {excluded.length === 0 ? (
              <p className="px-4 text-sm text-muted-foreground">
                {t("exclusions.empty")}
              </p>
            ) : (
              <RowList data-testid="excluded-channels">
                {excluded.map(({ channel, exclusionId }) => (
                  <li key={channel.broadcaster_user_id}>
                    <ChannelRowButton
                      channel={channel}
                      icon={<XIcon className="size-4 text-muted-foreground" />}
                      label={t("exclusions.remove_aria", {
                        channel: channel.broadcaster_display_name,
                      })}
                      // An unconfirmed add has no real id to delete yet.
                      disabled={isOptimisticExclusion(exclusionId)}
                      onClick={() =>
                        preference &&
                        removeExclusion.mutate({
                          preferenceId: preference.id,
                          exclusionId,
                          broadcasterUserId: channel.broadcaster_user_id,
                        })
                      }
                    />
                  </li>
                ))}
              </RowList>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="px-4 text-[15px] font-semibold">
              {t("exclusions.add_title")}
            </h3>
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder={t("alerts.channel_search_placeholder")}
              ariaLabel={t("alerts.channel_picker_search_aria")}
              clearLabel={t("alerts.clear_channel_search_aria")}
              className="mx-4"
            />
            {candidates.length === 0 ? (
              <p className="px-4 text-sm text-muted-foreground">
                {t("alerts.no_channels_found")}
              </p>
            ) : (
              <RowList>
                {candidates.map((channel) => (
                  <li key={channel.broadcaster_user_id}>
                    <ChannelRowButton
                      channel={channel}
                      icon={
                        <PlusIcon className="size-4 text-muted-foreground" />
                      }
                      label={t("exclusions.add_aria", {
                        channel: channel.broadcaster_display_name,
                      })}
                      onClick={() =>
                        preference &&
                        addExclusion.mutate({
                          preferenceId: preference.id,
                          broadcasterUserId: channel.broadcaster_user_id,
                        })
                      }
                    />
                  </li>
                ))}
              </RowList>
            )}
          </section>

          <div className="px-4">
            <button
              type="button"
              data-confirming={removeArmed || undefined}
              disabled={removingId === preference?.id}
              onClick={() => {
                if (!preference) return
                if (!removeArmed) {
                  arm(REMOVE_ALERT_ID)
                  return
                }
                const removedId = preference.id
                setRemovingId(removedId)
                removePreference.mutate(
                  { id: removedId, categoryName: preference.category_name },
                  {
                    onSuccess: () => {
                      if (openIdRef.current !== removedId) return
                      disarm()
                      onOpenChange(false)
                    },
                    onSettled: () =>
                      setRemovingId((id) => (id === removedId ? null : id)),
                  },
                )
              }}
              className={cn(
                "flex h-12 w-full items-center justify-center gap-2 rounded-lg text-[15px] font-medium transition-colors duration-200 motion-reduce:transition-none disabled:opacity-60",
                removeArmed
                  ? "bg-destructive text-white"
                  : "bg-destructive/15 text-destructive",
              )}
            >
              <Trash2Icon aria-hidden="true" className="size-4" />
              {removeArmed
                ? t("exclusions.remove_alert_confirm")
                : t("exclusions.remove_alert")}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
