import { useState } from "react"
import { toast } from "sonner"
import { AddChannelDialog } from "@/routes/alerts/components/add-channel-dialog"
import { SectionHeading } from "@/routes/alerts/components/section-heading"
import { ChannelAvatar } from "@/components/channel-avatar"
import { ROW_GRID, RowList, RowText } from "@/components/list-rows"
import { Button } from "@/components/ui/button"
import { useLanguage } from "@/context/language-context"
import {
  useBroadcasterMutes,
  useMuteBroadcaster,
  useUnmuteBroadcaster,
} from "@/hooks/use-notifications"
import type { FollowedChannel } from "@/types/channel"

interface MutedChannelsSectionProps {
  channels: FollowedChannel[]
}

/** Alerts-page list of active broadcaster mutes, each with an unmute action. */
export function MutedChannelsSection({ channels }: MutedChannelsSectionProps) {
  const { t } = useLanguage()
  const { data: mutes } = useBroadcasterMutes()
  const unmute = useUnmuteBroadcaster()
  const mute = useMuteBroadcaster()
  const [addOpen, setAddOpen] = useState(false)
  const mutedIds = new Set((mutes ?? []).map((m) => m.broadcaster_user_id))

  return (
    <section data-testid="muted-channels">
      <SectionHeading
        title={t("alerts.muted_title")}
        addText={t("alerts.add")}
        addLabel={t("alerts.mute_add_aria")}
        onAdd={() => setAddOpen(true)}
      />
      {(mutes ?? []).length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">
          {t("alerts.muted_empty")}
        </p>
      ) : (
        <RowList>
          {(mutes ?? []).map((m) => {
            // An unfollowed broadcaster's mute stays until the user removes
            // it, so fall back to the raw id when the channel isn't synced.
            const channel = channels.find(
              (c) => c.broadcaster_user_id === m.broadcaster_user_id,
            )
            const name =
              channel?.broadcaster_display_name ?? m.broadcaster_user_id
            return (
              <li key={m.id} data-broadcaster-user-id={m.broadcaster_user_id}>
                <div className={ROW_GRID}>
                  <ChannelAvatar
                    name={name}
                    imageUrl={channel?.broadcaster_profile_image_url ?? null}
                  />
                  <RowText title={name} />
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={unmute.isPending}
                    aria-label={t("alerts.unmute_aria", { channel: name })}
                    className="h-11"
                    onClick={() =>
                      unmute.mutate(m.id, {
                        onSuccess: () =>
                          toast.success(
                            t("mute.unmuted_toast", { channel: name }),
                          ),
                      })
                    }
                  >
                    {t("alerts.unmute")}
                  </Button>
                </div>
              </li>
            )
          })}
        </RowList>
      )}

      <AddChannelDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title={t("mute.add_title")}
        channels={channels.filter((c) => !mutedIds.has(c.broadcaster_user_id))}
        onSelect={(channel) => {
          setAddOpen(false)
          mute.mutate(channel.broadcaster_user_id, {
            onSuccess: () =>
              toast.success(
                t("mute.muted_toast", {
                  channel: channel.broadcaster_display_name,
                }),
              ),
          })
        }}
      />
    </section>
  )
}
