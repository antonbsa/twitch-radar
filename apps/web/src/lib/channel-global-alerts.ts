import type {
  ChannelPreference,
  GlobalPreference,
  GlobalPreferenceExclusion,
} from "@/types/preference"

/**
 * What a global alert does for one channel, in precedence order: a mute
 * suppresses everything, then an exclusion (unless the channel's own alert for
 * the category still fires, ADR 0054), else the global alert notifies.
 */
export type ChannelGlobalState = "muted" | "own_alert" | "excluded" | "notifies"

export interface ChannelGlobalAlert {
  preference: GlobalPreference
  /** The exclusion that mutes this global alert for the channel, if any. */
  exclusion: GlobalPreferenceExclusion | null
  state: ChannelGlobalState
}

/** One entry per global alert, with this broadcaster's exclusion state. */
export function channelGlobalAlerts(
  globalPreferences: GlobalPreference[],
  channelPreferences: ChannelPreference[],
  broadcasterUserId: string,
  isMuted: boolean,
): ChannelGlobalAlert[] {
  const ownCategoryIds = new Set(
    channelPreferences
      .filter((p) => p.broadcaster_user_id === broadcasterUserId)
      .map((p) => p.category_id),
  )
  return globalPreferences.map((preference) => {
    const exclusion =
      preference.exclusions.find(
        (e) => e.broadcaster_user_id === broadcasterUserId,
      ) ?? null
    const hasOwnAlert = ownCategoryIds.has(preference.category_id)
    return {
      preference,
      exclusion,
      state: stateFor(isMuted, exclusion !== null, hasOwnAlert),
    }
  })
}

function stateFor(
  isMuted: boolean,
  isExcluded: boolean,
  hasOwnAlert: boolean,
): ChannelGlobalState {
  if (isMuted) return "muted"
  if (!isExcluded) return "notifies"
  return hasOwnAlert ? "own_alert" : "excluded"
}
