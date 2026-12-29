import { describe, expect, it } from "vitest"
import { channelGlobalAlerts } from "../../../apps/web/src/lib/channel-global-alerts"
import type {
  ChannelPreference,
  GlobalPreference,
} from "../../../apps/web/src/types/preference"

const NOW = "2026-01-01T00:00:00.000Z"

function globalPref(categoryId: string, excluded: string[]): GlobalPreference {
  return {
    id: `g-${categoryId}`,
    category_id: categoryId,
    category_name: categoryId,
    box_art_url: null,
    created_at: NOW,
    exclusions: excluded.map((b) => ({
      id: `e-${categoryId}-${b}`,
      broadcaster_user_id: b,
      created_at: NOW,
    })),
  }
}

function channelPref(
  broadcaster: string,
  categoryId: string,
): ChannelPreference {
  return {
    id: `c-${broadcaster}-${categoryId}`,
    broadcaster_user_id: broadcaster,
    category_id: categoryId,
    category_name: categoryId,
    box_art_url: null,
    created_at: NOW,
  }
}

describe("channelGlobalAlerts", () => {
  it("should notify for a global alert that does not exclude the channel", () => {
    const [alert] = channelGlobalAlerts(
      [globalPref("c1", ["other"])],
      [],
      "1",
      false,
    )
    expect(alert).toMatchObject({ state: "notifies", exclusion: null })
  })

  it("should expose the exclusion when the channel is excluded", () => {
    const [alert] = channelGlobalAlerts(
      [globalPref("c1", ["1"])],
      [],
      "1",
      false,
    )
    expect(alert.state).toBe("excluded")
    expect(alert.exclusion?.id).toBe("e-c1-1")
  })

  it("should flag an excluded channel whose own alert covers the same category", () => {
    const [alert] = channelGlobalAlerts(
      [globalPref("c1", ["1"])],
      [channelPref("1", "c1")],
      "1",
      false,
    )
    expect(alert.state).toBe("own_alert")
  })

  it("should ignore another channel's own alert", () => {
    const [alert] = channelGlobalAlerts(
      [globalPref("c1", ["1"])],
      [channelPref("2", "c1")],
      "1",
      false,
    )
    expect(alert.state).toBe("excluded")
  })

  it("should report a muted channel as muted whatever its exclusions, keeping the exclusion", () => {
    const alerts = channelGlobalAlerts(
      [globalPref("c1", ["1"]), globalPref("c2", [])],
      [channelPref("1", "c1")],
      "1",
      true,
    )
    expect(alerts.map((a) => a.state)).toEqual(["muted", "muted"])
    expect(alerts[0].exclusion).not.toBeNull()
    expect(alerts[1].exclusion).toBeNull()
  })

  it("should return one entry per global alert", () => {
    expect(
      channelGlobalAlerts(
        [globalPref("a", []), globalPref("b", [])],
        [],
        "1",
        false,
      ),
    ).toHaveLength(2)
  })
})
