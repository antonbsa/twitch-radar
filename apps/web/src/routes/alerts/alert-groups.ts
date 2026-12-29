import type { ChannelPreference, GlobalPreference } from "@/types/preference"
import type { ChannelDialogTarget } from "@/components/channel-preferences-dialog"
import type { FollowedChannel } from "@/types/channel"

export interface AlertCategory {
  preferenceId: string
  categoryId: string
  categoryName: string
  boxArtUrl: string | null
  /** True when an active global preference covers this same category. */
  alsoGlobal: boolean
}

/** A channel row: what its dialog needs, plus the alerts and ordering data. */
export interface ChannelAlertGroup extends ChannelDialogTarget {
  viewerCount: number | null
  categories: AlertCategory[]
}

/**
 * Groups per-channel preferences into one entry per broadcaster, resolving
 * display metadata against the followed-channel list and flagging categories
 * that an active global preference already covers (exclusions applied).
 *
 * Ordering matches the Channels page (docs/architecture/web-client.md): live first
 * by viewer count descending, then offline by display name ascending, then any
 * channel missing from the followed list.
 */
export function buildChannelAlertGroups(
  channelPreferences: ChannelPreference[],
  channels: FollowedChannel[],
  coversGlobally: (broadcasterUserId: string, categoryId: string) => boolean,
): ChannelAlertGroup[] {
  const channelById = new Map(
    channels.map((channel) => [channel.broadcaster_user_id, channel]),
  )
  const groups = new Map<string, ChannelAlertGroup>()

  for (const preference of channelPreferences) {
    const id = preference.broadcaster_user_id
    let group = groups.get(id)

    if (!group) {
      const channel = channelById.get(id)
      group = {
        broadcasterUserId: id,
        displayName: channel?.broadcaster_display_name ?? id,
        profileImageUrl: channel?.broadcaster_profile_image_url ?? null,
        isLive: channel?.is_live ?? false,
        viewerCount: channel?.viewer_count ?? null,
        isUnsynced: channel === undefined,
        categories: [],
      }
      groups.set(id, group)
    }

    group.categories.push({
      preferenceId: preference.id,
      categoryId: preference.category_id,
      categoryName: preference.category_name,
      boxArtUrl: preference.box_art_url,
      alsoGlobal: coversGlobally(id, preference.category_id),
    })
  }

  for (const group of groups.values()) {
    group.categories.sort((a, b) =>
      a.categoryName.localeCompare(b.categoryName, undefined, {
        sensitivity: "base",
      }),
    )
  }

  return [...groups.values()].sort(compareGroups)
}

/**
 * Filters already-built channel alert groups by a case-insensitive substring
 * match against display name, mirroring `channel-filters.ts`'s
 * `matchesSearch`. An empty/whitespace-only query matches everything.
 */
export function filterChannelAlertGroups(
  groups: ChannelAlertGroup[],
  search: string,
): ChannelAlertGroup[] {
  const query = search.trim().toLowerCase()
  if (query === "") return groups
  return groups.filter((group) =>
    group.displayName.toLowerCase().includes(query),
  )
}

function rank(group: ChannelAlertGroup): number {
  if (group.isUnsynced) return 2
  return group.isLive ? 0 : 1
}

function compareGroups(a: ChannelAlertGroup, b: ChannelAlertGroup): number {
  const rankDelta = rank(a) - rank(b)
  if (rankDelta !== 0) return rankDelta

  if (rank(a) === 0) {
    return (b.viewerCount ?? 0) - (a.viewerCount ?? 0)
  }

  return a.displayName.localeCompare(b.displayName, undefined, {
    sensitivity: "base",
  })
}

/** Global alerts shown before the "Show all" toggle. */
export const GLOBAL_ALERTS_COLLAPSED_COUNT = 5

/** Covers shown on a channel row before the "+N". */
export const CHANNEL_COVERS_MAX = 3

/**
 * Exclusions the category dialog can list: it names channels from the synced
 * follows, so an exclusion for a broadcaster missing from them isn't counted.
 */
export function countListedExclusions(
  preference: GlobalPreference,
  channels: FollowedChannel[],
): number {
  const followed = new Set(channels.map((c) => c.broadcaster_user_id))
  const excluded = new Set(
    preference.exclusions
      .map((e) => e.broadcaster_user_id)
      .filter((id) => followed.has(id)),
  )
  return excluded.size
}

/** The first `GLOBAL_ALERTS_COLLAPSED_COUNT` global alerts unless `showAll`. */
export function visibleGlobalPreferences(
  preferences: GlobalPreference[],
  showAll: boolean,
): GlobalPreference[] {
  return showAll
    ? preferences
    : preferences.slice(0, GLOBAL_ALERTS_COLLAPSED_COUNT)
}

/** Covers to draw for a channel row and how many more categories they stand for. */
export function summarizeCovers(categories: AlertCategory[]): {
  covers: AlertCategory[]
  extra: number
} {
  return {
    covers: categories.slice(0, CHANNEL_COVERS_MAX),
    extra: Math.max(0, categories.length - CHANNEL_COVERS_MAX),
  }
}
