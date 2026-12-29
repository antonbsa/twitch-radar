import { afterAll, beforeAll, describe, expect } from "vitest"
import type { Locator, Page } from "playwright"
import {
  E2E_BROADCASTER_PREFIX,
  resetState,
  seedChannelState,
  seedFollowedChannels,
  seedPreferences,
} from "./orchestrator/test-seam-client"
import { WEB_URL } from "./setup/browser"
import { it } from "./setup/fixtures"
import { expectHidden, expectVisible } from "./setup/assertions"
import {
  mockNotificationPermission,
  mockPushEnvironment,
} from "./setup/push-mocks"

function broadcasterId(suffix: string): string {
  return `${E2E_BROADCASTER_PREFIX}alerts_${suffix}`
}

/** Opens a global alert's category dialog from the index list. */
async function openCategoryDialog(page: Page, categoryName: string) {
  await page
    .getByTestId("global-alerts")
    .getByRole("button", { name: new RegExp(categoryName) })
    .click()
  const dialog = page.getByTestId("exclusions-dialog")
  await expectVisible(dialog)
  return dialog
}

/** Opens a channel's dialog from its row on the index list. */
async function openChannelDialog(page: Page, displayName: string) {
  await page
    .locator(
      `[data-testid="channel-alerts-row"][data-display-name="${displayName}"] button`,
    )
    .click()
  const dialog = page.getByTestId("channel-dialog")
  await expectVisible(dialog)
  return dialog
}

/** The two-step "Remove alert" button of an open category dialog. */
async function removeGlobalAlert(dialog: Locator) {
  await dialog.getByRole("button", { name: "Remove alert" }).click()
  await expectVisible(dialog.locator('[data-confirming="true"]'))
  await dialog.getByRole("button", { name: "Tap again to remove" }).click()
  await expectHidden(dialog)
}

describe("Alerts view", () => {
  beforeAll(async () => {
    await resetState()
  })

  afterAll(async () => {
    await resetState()
  })

  it("should show the empty state when there are no global alerts", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { channel: [], global: [] } }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("No global alerts set."))
  })

  it("should surface the error state quickly when preferences fail to load (no 4xx retry)", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          error: { code: "not_found", message: "Route not found" },
        }),
      }),
    )
    await page.goto(`${WEB_URL}/alerts`)

    await expectVisible(
      page.getByText("Failed to load alerts. Try again later."),
      2000,
    )
  })

  it("should open the add-category dialog full-screen and dismiss it with the close button", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { channel: [], global: [] } }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await page.getByRole("button", { name: "Add global category" }).click()

    const dialog = page.getByRole("dialog")
    await expectVisible(dialog)
    await expectVisible(dialog.getByText("Add Category"))

    // Full-screen on every viewport (#20): no overlay is left exposed to tap,
    // so the close button is the dismiss path.
    const box = await dialog.boundingBox()
    const viewport = page.viewportSize()
    expect(box).toEqual({
      x: 0,
      y: 0,
      width: viewport?.width,
      height: viewport?.height,
    })

    await dialog.getByRole("button", { name: "Close" }).click()
    await expectHidden(dialog)
  })

  it("should open the add-category dialog as a centered, size-constrained dialog on desktop and dismiss it by clicking outside", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { channel: [], global: [] } }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await page.getByRole("button", { name: "Add global category" }).click()

    const dialog = page.getByRole("dialog")
    await expectVisible(dialog)
    await expectVisible(dialog.getByText("Add Category"))

    // Smaller than the page behind it, centered, with the overlay left to
    // click (#40).
    await expect
      .poll(async () => (await dialog.boundingBox())?.width)
      .toBeLessThanOrEqual(512)
    const box = await dialog.boundingBox()
    expect(box?.height).toBeLessThan(800)
    expect((box?.x ?? 0) + (box?.width ?? 0) / 2).toBeCloseTo(640, 0)

    await page.mouse.click(10, 10)
    await expectHidden(dialog)
  })

  it("should add and remove a global category preference end to end", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    // Headless Chromium's default notification permission in this tier is
    // "denied" (not "default"/undecided) — mock the undecided state
    // explicitly so this exercises the "not enabled yet" prompt copy the
    // test asserts on, not the "blocked" one.
    await mockNotificationPermission(page, "default")
    // Only category search is mocked — this tier has no mock Twitch server
    // and search proxies to the real Twitch API. The preference add/remove
    // round-trips below hit the real backend (the seeded E2E user has no
    // followed channels, so no monitoring work reaches Twitch either).
    // A failed image swaps in the placeholder, so serve a real (1px) one.
    await page.route("**/static-cdn.jtvnw.net/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "image/gif",
        body: Buffer.from("R0lGODlhAQABAAAAACwAAAAAAQABAAA=", "base64"),
      }),
    )
    await page.route("**/api/categories/search*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: "27471",
              name: "Minecraft",
              box_art_url:
                "https://static-cdn.jtvnw.net/ttv-boxart/27471_IGDB-{width}x{height}.jpg",
            },
          ],
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("No global alerts set."))

    await page.getByRole("button", { name: "Add global category" }).click()
    const dialog = page.getByRole("dialog")
    await expectVisible(dialog)

    await dialog.getByPlaceholder("Search categories").fill("mine")
    await expectVisible(
      dialog.locator(
        'img[src="https://static-cdn.jtvnw.net/ttv-boxart/27471_IGDB-40x54.jpg"]',
      ),
    )
    await dialog.getByRole("button", { name: "Minecraft" }).click()

    // The sheet closes on success and the refreshed list shows the new
    // alert; push isn't enabled in this test, so an enable-push toast also
    // surfaces (rendered outside the sheet, so it doesn't need to stay open).
    await expectHidden(dialog)
    await expectVisible(
      page.getByText("Enable notifications so you don't miss this alert."),
    )
    await expectVisible(page.getByText("Minecraft"))
    await expectHidden(page.getByText("No global alerts set."))
    // Toast controls are 44px touch targets, like the dialog close buttons.
    const toast = page.locator("[data-sonner-toast]")
    for (const control of [
      toast.getByRole("button", { name: "Enable" }),
      toast.locator("[data-close-button]"),
    ]) {
      await expect
        .poll(async () => (await control.boundingBox())?.height)
        .toBeGreaterThanOrEqual(44)
    }
    // The push prompt takes over the "Alert created" toast's slot (#24).
    expect(await page.locator("[data-sonner-toast]").count()).toBe(1)
    expect(await page.getByText("Alert created:").count()).toBe(0)

    // First tap only arms the removal; the second one removes it and closes
    // the dialog.
    await removeGlobalAlert(await openCategoryDialog(page, "Minecraft"))
    await expectVisible(page.getByText("No global alerts set."))
    // The removal toast replaces the prompt in the same slot without
    // inheriting its Enable action.
    await expectVisible(
      page.locator("[data-sonner-toast]", {
        hasText: "Alert removed: All channels · Minecraft",
      }),
    )
    expect(await page.locator("[data-sonner-toast]").count()).toBe(1)
    expect(await page.getByRole("button", { name: "Enable" }).count()).toBe(0)
  })

  it("should show an error toast and keep the dialog open when adding a category fails", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/categories/search*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: "27471", name: "Minecraft", box_art_url: null }],
        }),
      }),
    )
    await page.route("**/api/preferences/global", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "internal_error",
            message: "boom",
            requestId: "req_e2e",
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await page.getByRole("button", { name: "Add global category" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByPlaceholder("Search categories").fill("mine")
    await dialog.getByRole("button", { name: "Minecraft" }).click()

    await expectVisible(page.getByText("Could not save the alert. Try again."))
    await expectVisible(dialog)
    expect(await page.getByText("Alert created:").count()).toBe(0)
  })

  // These two run before any test below seeds followed channels: adding a
  // global preference re-evaluates monitoring for every followed broadcaster
  // (ADR 0007), and with the E2E user's follows piling up across this
  // no-per-test-reset describe block, that real Twitch round-trip starts
  // failing once enough test-fixture broadcasters exist.
  it("should show an enable-push toast after adding a category while not enabled", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await mockPushEnvironment(page)
    await page.route("**/api/categories/search*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: "509658", name: "Just Chatting", box_art_url: null }],
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await page.getByRole("button", { name: "Add global category" }).click()
    const dialog = page.getByRole("dialog")
    await expectVisible(dialog)

    await dialog.getByPlaceholder("Search categories").fill("just")
    await dialog.getByRole("button", { name: "Just Chatting" }).click()

    // The sheet closes on success as before (#29) — the push prompt is a
    // toast, rendered outside the sheet, so it doesn't need to stay open.
    await expectHidden(dialog)
    const prompt = page.getByText(
      "Enable notifications so you don't miss this alert.",
    )
    await expectVisible(prompt)
    await page.getByRole("button", { name: "Enable" }).click()

    // Clean up so this test's state doesn't leak into the next one (this
    // describe block only resets in beforeAll/afterAll, not between tests).
    await removeGlobalAlert(await openCategoryDialog(page, "Just Chatting"))
    await expectHidden(page.getByTestId("global-alerts"))
  })

  it("should not prompt to enable push when it is already enabled", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await mockPushEnvironment(page)
    // A different category than the previous test's, so this test doesn't
    // depend on that test's cleanup having run first.
    await page.route("**/api/categories/search*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: "26936", name: "Music", box_art_url: null }],
        }),
      }),
    )

    // Enable push for real via the Account tab before exercising the flow
    // under test, so the add-category mutation below sees status "enabled".
    // Switch tabs via the in-app nav (client-side route change), not
    // page.goto — a real browser navigation re-runs the mocked Push API's
    // init script from scratch, resetting its in-memory subscription and
    // making push look "not enabled" again on the next page.
    await page.goto(`${WEB_URL}/account`)
    await page.getByRole("button", { name: "Enable Notifications" }).click()
    await expectVisible(page.getByText("Status: Enabled"))

    await page.getByRole("link", { name: "Alerts" }).click()
    await page.getByRole("button", { name: "Add global category" }).click()
    const dialog = page.getByRole("dialog")
    await expectVisible(dialog)

    await dialog.getByPlaceholder("Search categories").fill("music")
    await dialog.getByRole("button", { name: "Music" }).click()

    // No prompt — the sheet closes on success exactly as before #29, and
    // the plain success toast stays.
    await expectHidden(dialog)
    await expectVisible(
      page.getByTestId("global-alerts").getByRole("button", { name: /Music/ }),
    )
    await expectVisible(page.getByText("Alert created:"))
    expect(
      await page
        .getByText("Enable notifications so you don't miss this alert.")
        .count(),
    ).toBe(0)
  })

  it("should show both section empty states without any tab navigation", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { channel: [], global: [] } }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)

    await expectVisible(page.getByRole("heading", { name: "All channels" }))
    await expectVisible(page.getByText("No global alerts set."))
    await expectVisible(page.getByRole("heading", { name: "Per channel" }))
    await expectVisible(page.getByText("No per-channel alerts set."))
    expect(await page.getByRole("tab").count()).toBe(0)
  })

  it("should group a channel's categories into one row and remove one of them from its dialog", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("grouped")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "groupedstreamer",
        broadcasterDisplayName: "GroupedStreamer",
      },
    ])

    const { page } = authenticatedSession
    let gtaRemoved = false

    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_minecraft",
                broadcaster_user_id: id,
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
              },
              ...(gtaRemoved
                ? []
                : [
                    {
                      id: "pref_gta",
                      broadcaster_user_id: id,
                      category_id: "32982",
                      category_name: "GTA V",
                      created_at: new Date().toISOString(),
                    },
                  ]),
            ],
            global: [],
          },
        }),
      }),
    )
    await page.route("**/api/preferences/channel/pref_gta", (route) => {
      gtaRemoved = true
      return route.fulfill({ status: 204, body: "" })
    })

    await page.goto(`${WEB_URL}/alerts`)

    // One row, one name, both categories listed in order.
    const row = page.locator('[data-testid="channel-alerts-row"]')
    await expectVisible(row)
    expect(await row.count()).toBe(1)
    await expectVisible(row.getByText("GTA V, Minecraft"))

    const dialog = await openChannelDialog(page, "GroupedStreamer")
    const removeGta = dialog.getByRole("button", { name: "Remove GTA V" })
    await removeGta.click()
    await expectVisible(dialog.locator('[data-confirming="true"]'))
    await removeGta.click()

    await expectHidden(removeGta)
    await expectVisible(
      page.locator("[data-sonner-toast]", {
        hasText: "Alert removed: GroupedStreamer · GTA V",
      }),
    )
    // The dialog stays open; the index row now lists the remaining category.
    await expectVisible(
      dialog.getByRole("button", { name: "Remove Minecraft" }),
    )
    await expectVisible(row.getByText("Minecraft", { exact: true }))
  })

  it("should mark a per-channel category that an active global preference also covers, on the row and in the dialog", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("overlap")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "overlapstreamer",
        broadcasterDisplayName: "OverlapStreamer",
      },
    ])

    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_overlap",
                broadcaster_user_id: id,
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
              },
            ],
            global: [
              {
                id: "glob_overlap",
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
                exclusions: [],
              },
            ],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)

    // The cover carries a globe badge on the index row.
    await expectVisible(page.getByTestId("also-global-badge"))

    const dialog = await openChannelDialog(page, "OverlapStreamer")
    await expectVisible(dialog.getByText("Also in All channels"))
    // Still removable despite the marker.
    await expectVisible(
      dialog.getByRole("button", { name: "Remove Minecraft" }),
    )
  })

  it("should sort live channels above offline ones", async ({
    authenticatedSession,
  }) => {
    const liveId = broadcasterId("sortlive")
    const offlineId = broadcasterId("sortoffline")
    await seedFollowedChannels([
      {
        broadcasterUserId: offlineId,
        broadcasterLogin: "aaaoffline",
        broadcasterDisplayName: "AaaOffline",
      },
      {
        broadcasterUserId: liveId,
        broadcasterLogin: "zzzlive",
        broadcasterDisplayName: "ZzzLive",
      },
    ])
    await seedChannelState([
      { broadcasterUserId: offlineId, isLive: false },
      { broadcasterUserId: liveId, isLive: true, viewerCount: 100 },
    ])

    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_offline",
                broadcaster_user_id: offlineId,
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
              },
              {
                id: "pref_live",
                broadcaster_user_id: liveId,
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
              },
            ],
            global: [],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("ZzzLive"))

    const names = await page
      .locator('[data-testid="channel-alerts-row"]')
      .evaluateAll((rows) =>
        rows.map((row) => row.getAttribute("data-display-name")),
      )
    expect(names).toEqual(["ZzzLive", "AaaOffline"])
  })

  it("should label a globally-covered category in search without disabling it", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("searchlabel")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "labelstreamer",
        broadcasterDisplayName: "LabelStreamer",
      },
    ])

    const { page } = authenticatedSession
    await page.route("**/api/categories/search*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: "27471", name: "Minecraft", box_art_url: null }],
        }),
      }),
    )
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_other",
                broadcaster_user_id: id,
                category_id: "32982",
                category_name: "GTA V",
                created_at: new Date().toISOString(),
              },
            ],
            global: [
              {
                id: "glob_mc",
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
                exclusions: [],
              },
            ],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    const dialog = await openChannelDialog(page, "LabelStreamer")
    await dialog.getByPlaceholder("Add a category").fill("mine")

    const result = dialog.getByRole("button", { name: /Minecraft/ })
    await expectVisible(result)
    await expectVisible(dialog.getByText("already in All channels"))
    // Labelled, but still selectable — pinning per-channel is deliberate.
    expect(await result.isEnabled()).toBe(true)
  })

  it("should add a category to a channel that has no preferences yet", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("newchannel")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "freshstreamer",
        broadcasterDisplayName: "FreshStreamer",
      },
    ])

    const { page } = authenticatedSession
    let categoryAdded = false

    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: categoryAdded
              ? [
                  {
                    id: "pref_minecraft",
                    broadcaster_user_id: id,
                    category_id: "27471",
                    category_name: "Minecraft",
                    created_at: new Date().toISOString(),
                  },
                ]
              : [],
            global: [],
          },
        }),
      }),
    )
    await page.route("**/api/preferences/channel", (route) => {
      categoryAdded = true
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "pref_minecraft",
            user_id: "e2e-user",
            broadcaster_user_id: id,
            category_id: "27471",
            category_name: "Minecraft",
            created_at: new Date().toISOString(),
            disabled_at: null,
          },
        }),
      })
    })
    await page.route("**/api/categories/search*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: "27471", name: "Minecraft", box_art_url: null }],
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("No per-channel alerts set."))

    await page.getByRole("button", { name: "Add channel", exact: true }).click()
    const picker = page.getByRole("dialog")
    await expectVisible(picker)
    await expectVisible(picker.getByText("Add channel"))

    await picker.getByRole("button", { name: "FreshStreamer" }).click()

    // Both dialogs briefly exist during close animation, so assert on unique content
    await expectHidden(page.getByText("Add channel"))
    await expectVisible(page.getByPlaceholder("Add a category"))

    await page.getByPlaceholder("Add a category").fill("mine")
    await page.getByRole("button", { name: "Minecraft" }).click()

    // The dialog stays open after adding; the row shows up behind it.
    const row = page.locator(
      '[data-testid="channel-alerts-row"][data-display-name="FreshStreamer"]',
    )
    await expectVisible(row)
    await expectVisible(row.getByText("Minecraft"))
    await expectVisible(page.getByRole("button", { name: "Remove Minecraft" }))
  })

  it("should arm one removal at a time in the channel dialog, reset after 3s and disarm on close", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("singlearm")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "singlearmstreamer",
        broadcasterDisplayName: "SingleArmStreamer",
      },
    ])

    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_singlearm_gta",
                broadcaster_user_id: id,
                category_id: "32982",
                category_name: "GTA V",
                created_at: new Date().toISOString(),
              },
              {
                id: "pref_singlearm_mc",
                broadcaster_user_id: id,
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
              },
            ],
            global: [],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    const dialog = await openChannelDialog(page, "SingleArmStreamer")
    const gta = dialog.getByRole("button", { name: "Remove GTA V" })
    const minecraft = dialog.getByRole("button", { name: "Remove Minecraft" })
    const armed = dialog.locator('[data-confirming="true"]')

    // The same button element carries both states, and keeps a 44px target.
    const handle = await gta.elementHandle()
    await gta.click()
    await expectVisible(armed)
    expect(await handle?.getAttribute("data-confirming")).toBe("true")
    expect((await gta.boundingBox())?.height).toBeGreaterThanOrEqual(44)

    // Arming another one disarms the first.
    await minecraft.click()
    expect(await armed.count()).toBe(1)
    expect(await minecraft.getAttribute("data-confirming")).toBe("true")
    expect(await gta.getAttribute("data-confirming")).toBeNull()

    // Nothing confirms it: it resets by itself after about 3s.
    await expectHidden(armed, 5000)

    // Closing leaves nothing armed.
    await gta.click()
    await expectVisible(armed)
    await dialog.getByRole("button", { name: "Close" }).click()
    await expectHidden(dialog)
    await openChannelDialog(page, "SingleArmStreamer")
    expect(await armed.count()).toBe(0)
  })

  it("should filter per-channel cards by the channel search input", async ({
    authenticatedSession,
  }) => {
    const matchId = broadcasterId("searchmatch")
    const otherId = broadcasterId("searchother")
    await seedFollowedChannels([
      {
        broadcasterUserId: matchId,
        broadcasterLogin: "alanzoka",
        broadcasterDisplayName: "Alanzoka",
      },
      {
        broadcasterUserId: otherId,
        broadcasterLogin: "gaules",
        broadcasterDisplayName: "Gaules",
      },
    ])

    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_search_match",
                broadcaster_user_id: matchId,
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
              },
              {
                id: "pref_search_other",
                broadcaster_user_id: otherId,
                category_id: "32982",
                category_name: "GTA V",
                created_at: new Date().toISOString(),
              },
            ],
            global: [],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("Alanzoka"))
    await expectVisible(page.getByText("Gaules"))

    const search = page.getByRole("textbox", { name: "Search channels" })
    await search.fill("alan")
    await expectVisible(page.getByText("Alanzoka"))
    await expectHidden(page.getByText("Gaules"))

    // The clear button appears once there's text, and restores the full list.
    await page.getByRole("button", { name: "Clear search" }).click()
    await expectVisible(page.getByText("Alanzoka"))
    await expectVisible(page.getByText("Gaules"))
  })

  it("should show a no-matches message when the channel search matches nothing", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("searchnomatch")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "nomatchstreamer",
        broadcasterDisplayName: "NoMatchStreamer",
      },
    ])

    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_nomatch",
                broadcaster_user_id: id,
                category_id: "27471",
                category_name: "Minecraft",
                created_at: new Date().toISOString(),
              },
            ],
            global: [],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("NoMatchStreamer"))

    const search = page.getByRole("textbox", { name: "Search channels" })
    await search.fill("zzz-does-not-exist")

    await expectHidden(page.getByText("NoMatchStreamer"))
    await expectVisible(page.getByText("No channels match your search."))
    // Distinct from the zero-preferences empty state.
    await expectHidden(page.getByText("No per-channel alerts set."))
  })

  it("should not show the channel search input when there are no per-channel alerts yet", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { channel: [], global: [] } }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("No per-channel alerts set."))
    expect(
      await page.getByRole("textbox", { name: "Search channels" }).count(),
    ).toBe(0)
    // The add-channel affordance stays available even with nothing configured.
    await expectVisible(
      page.getByRole("button", { name: "Add channel", exact: true }),
    )
  })

  it("should pause and resume all notifications, keeping the description while paused", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.goto(`${WEB_URL}/alerts`)

    const toggle = page.getByRole("switch", {
      name: "Pause all notifications",
    })
    await expectVisible(toggle)
    expect(await toggle.getAttribute("aria-checked")).toBe("false")
    expect(await page.getByTestId("pause-description").count()).toBe(0)

    await toggle.click()
    await expectVisible(page.getByTestId("pause-description"))
    expect(await toggle.getAttribute("aria-checked")).toBe("true")

    // The paused state is persisted, not just local: it survives a reload.
    await page.reload()
    await expectVisible(page.getByTestId("pause-description"))

    // The strip's own button resumes.
    await page
      .getByTestId("pause-strip")
      .getByRole("button", { name: "Resume" })
      .click()
    await expectHidden(page.getByTestId("pause-description"))
  })

  it("should dock the pause strip above the tab bar without moving the list", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { channel: [], global: [] } }),
      }),
    )
    await page.goto(`${WEB_URL}/alerts`)
    // Short content: the strip must still reach the tab bar.
    const heading = page.getByRole("heading", { name: "Per channel" })
    await expectVisible(heading)
    const before = await heading.boundingBox()

    await page.getByRole("switch", { name: "Pause all notifications" }).click()
    const strip = page.getByTestId("pause-strip")
    await expectVisible(strip)

    const after = await heading.boundingBox()
    expect(after?.y).toBe(before?.y)
    const stripBox = await strip.boundingBox()
    const navBox = await page.locator("nav").boundingBox()
    expect((stripBox?.y ?? 0) + (stripBox?.height ?? 0)).toBeCloseTo(
      navBox?.y ?? -1,
      0,
    )

    await strip.getByRole("button", { name: "Resume" }).click()
    await expectHidden(strip)
  })

  it("should mute a channel from its detail modal and unmute it from the Alerts page", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("mute")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "mutestreamer",
        broadcasterDisplayName: "MuteStreamer",
      },
    ])
    await seedChannelState([{ broadcasterUserId: id, isLive: false }])

    const { page } = authenticatedSession
    await page.goto(WEB_URL)
    const row = page.locator(
      `[data-testid="channel-row"][data-broadcaster-user-id="${id}"]`,
    )
    await expectVisible(row)
    expect(await row.getByTestId("muted-indicator").count()).toBe(0)
    await row.click()

    const modal = page.getByTestId("channel-detail-modal")
    await modal.getByRole("button", { name: "Mute channel" }).click()
    await expectVisible(modal.getByRole("button", { name: "Unmute" }))
    await expectVisible(modal.getByTestId("muted-indicator"))
    await expectVisible(page.getByText("MuteStreamer muted"))
    await page.keyboard.press("Escape")
    await expectVisible(row.getByTestId("muted-indicator"))

    await page.goto(`${WEB_URL}/alerts`)
    const muted = page.getByTestId("muted-channels")
    await expectVisible(muted.getByText("MuteStreamer"))
    await muted.getByRole("button", { name: "Unmute MuteStreamer" }).click()
    await expectVisible(page.getByText("No muted channels."))
    await expectVisible(page.getByText("MuteStreamer unmuted"))

    // The add button mutes straight from the picker.
    await muted.getByRole("button", { name: "Add channel to mute" }).click()
    await page.getByRole("button", { name: "MuteStreamer" }).click()
    await expectVisible(muted.getByText("MuteStreamer"))
  })

  it("should show box art on the global alert row and in the category dialog title", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("https://static-cdn.jtvnw.net/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "image/gif",
        body: Buffer.from("R0lGODlhAQABAAAAACwAAAAAAQABAAA=", "base64"),
      }),
    )
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [],
            global: [
              {
                id: "pref_art",
                category_id: "27471",
                category_name: "Minecraft",
                box_art_url:
                  "https://static-cdn.jtvnw.net/ttv-boxart/27471_IGDB-{width}x{height}.jpg",
                created_at: "2024-06-01T12:00:00Z",
                exclusions: [],
              },
            ],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    const artSelector =
      'img[src="https://static-cdn.jtvnw.net/ttv-boxart/27471_IGDB-40x54.jpg"]'
    await expectVisible(page.getByTestId("global-alerts").locator(artSelector))

    const dialog = await openCategoryDialog(page, "Minecraft")
    await expectVisible(dialog.locator(artSelector))
  })

  it("should add and remove a global category exclusion from the category dialog", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("exclusion")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "exclusionstreamer",
        broadcasterDisplayName: "ExclusionStreamer",
      },
    ])
    // Own category: soft-disabled rows from earlier tests keep their unique slot.
    await seedPreferences({
      global: [
        { categoryId: "exclusion_cat", categoryName: "Exclusion Category" },
      ],
    })

    const { page } = authenticatedSession
    await page.goto(`${WEB_URL}/alerts`)
    await expectVisible(page.getByText("No exceptions").first())
    const dialog = await openCategoryDialog(page, "Exclusion Category")
    await expectVisible(dialog.getByText("No channels excluded."))

    await dialog
      .getByRole("button", { name: "Exclude ExclusionStreamer" })
      .click()
    const excluded = dialog.getByTestId("excluded-channels")
    await expectVisible(excluded.getByText("ExclusionStreamer"))

    // Persisted: the exclusion survives a reload.
    await page.reload()
    await expectVisible(
      page
        .getByTestId("global-alerts")
        .getByRole("button", { name: /Exclusion Category.*Except 1 channel/ }),
    )
    await openCategoryDialog(page, "Exclusion Category")
    await expectVisible(
      page.getByTestId("excluded-channels").getByText("ExclusionStreamer"),
    )

    await page
      .getByRole("button", { name: "Stop excluding ExclusionStreamer" })
      .click()
    await expectVisible(page.getByText("No channels excluded."))
  })
  it("should update the exclusions list before the API responds and revert on failure", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("optimistic")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "optimisticstreamer",
        broadcasterDisplayName: "OptimisticStreamer",
      },
    ])
    await seedPreferences({
      global: [
        { categoryId: "optimistic_cat", categoryName: "Optimistic Category" },
      ],
    })

    const { page } = authenticatedSession
    await page.goto(`${WEB_URL}/alerts`)
    const dialog = await openCategoryDialog(page, "Optimistic Category")

    // Hold the POST: the row must already be in the excluded list.
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(
      "**/api/preferences/global/*/exclusions",
      async (route) => {
        await held
        await route.continue()
      },
    )
    await dialog
      .getByRole("button", { name: "Exclude OptimisticStreamer" })
      .click()
    await expectVisible(
      dialog.getByTestId("excluded-channels").getByText("OptimisticStreamer"),
    )
    const posted = page.waitForResponse(
      (res) =>
        res.request().method() === "POST" && res.url().includes("/exclusions"),
    )
    // The row's remove button stays disabled until this refetch swaps the
    // optimistic id for the real one.
    const refetched = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        new URL(res.url()).pathname === "/api/preferences",
    )
    release()
    await posted
    await refetched
    await page.unroute("**/api/preferences/global/*/exclusions")

    // A failing DELETE puts the row back once the refetch lands.
    await page.route("**/api/preferences/global/*/exclusions/*", (route) =>
      route.fulfill({ status: 500, body: "{}" }),
    )
    await dialog
      .getByRole("button", { name: "Stop excluding OptimisticStreamer" })
      .click()
    await expectVisible(
      dialog.getByTestId("excluded-channels").getByText("OptimisticStreamer"),
    )
  })

  it("should keep a channel's exclusions in step between its dialog, the category dialog and the index count", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("crossside")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "crosssidestreamer",
        broadcasterDisplayName: "CrossSideStreamer",
      },
    ])
    await seedPreferences({
      global: [{ categoryId: "cross_cat", categoryName: "Cross Category" }],
    })

    const { page } = authenticatedSession
    await page.goto(`${WEB_URL}/alerts`)
    const globalRow = page
      .getByTestId("global-alerts")
      .getByRole("button", { name: /Cross Category/ })
    await expectVisible(globalRow.getByText("No exceptions"))

    // The picker lists channels without alerts too.
    await page.getByRole("button", { name: "Add channel", exact: true }).click()
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "CrossSideStreamer" })
      .click()
    const channelDialog = page.getByTestId("channel-dialog")
    await expectVisible(channelDialog)
    const toggle = channelDialog.getByRole("switch", {
      name: "Cross Category",
    })
    await expectVisible(toggle)
    expect(await toggle.isChecked()).toBe(true)
    const switchRow = channelDialog.locator(
      'li[data-category-name="Cross Category"]',
    )
    await expectVisible(switchRow.getByText("Notifies", { exact: true }))

    // Hold the POST: the switch flips at once but stays disabled until the
    // exclusion has a real id to delete.
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route(
      "**/api/preferences/global/*/exclusions",
      async (route) => {
        await held
        await route.continue()
      },
    )
    await toggle.click()
    await expectVisible(switchRow.getByText("Doesn't notify for this channel"))
    expect(await toggle.isChecked()).toBe(false)
    expect(await toggle.getAttribute("aria-disabled")).toBe("true")
    const refetched = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        new URL(res.url()).pathname === "/api/preferences",
    )
    release()
    await refetched
    await page.unroute("**/api/preferences/global/*/exclusions")
    await expect
      .poll(() => toggle.getAttribute("aria-disabled"))
      .not.toBe("true")

    // The index count and the category dialog follow.
    await channelDialog.getByRole("button", { name: "Close" }).click()
    await expectHidden(channelDialog)
    await expectVisible(globalRow.getByText("Except 1 channel"))
    const categoryDialog = await openCategoryDialog(page, "Cross Category")
    await expectVisible(
      categoryDialog
        .getByTestId("excluded-channels")
        .getByText("CrossSideStreamer"),
    )

    // And the reverse: re-including from the category side flips the switch.
    await categoryDialog
      .getByRole("button", { name: "Stop excluding CrossSideStreamer" })
      .click()
    await expectVisible(categoryDialog.getByText("No channels excluded."))
    await categoryDialog.getByRole("button", { name: "Close" }).click()
    await expectHidden(categoryDialog)
    await expectVisible(globalRow.getByText("No exceptions"))

    await page.getByRole("button", { name: "Add channel", exact: true }).click()
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "CrossSideStreamer" })
      .click()
    await expectVisible(
      page
        .getByTestId("channel-dialog")
        .getByRole("switch", { name: "Cross Category", checked: true }),
    )
  })

  it("should say an excluded channel still notifies through its own alert", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("ownalert")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "ownalertstreamer",
        broadcasterDisplayName: "OwnAlertStreamer",
      },
    ])

    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_ownalert",
                broadcaster_user_id: id,
                category_id: "27471",
                category_name: "Minecraft",
                box_art_url: null,
                created_at: new Date().toISOString(),
              },
            ],
            global: [
              {
                id: "glob_ownalert",
                category_id: "27471",
                category_name: "Minecraft",
                box_art_url: null,
                created_at: new Date().toISOString(),
                exclusions: [
                  {
                    id: "excl_ownalert",
                    broadcaster_user_id: id,
                    created_at: new Date().toISOString(),
                  },
                ],
              },
            ],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    const dialog = await openChannelDialog(page, "OwnAlertStreamer")
    const toggle = dialog.getByRole("switch", { name: "Minecraft" })
    expect(await toggle.isChecked()).toBe(false)
    await expectVisible(
      dialog.getByText("Still notifies through its own alert"),
    )
    // Excluding never touches the channel's own alert.
    await expectVisible(
      dialog.getByRole("button", { name: "Remove Minecraft" }),
    )
  })

  it("should let a channel missing from the synced follows open its dialog for removal only", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("unsynced")
    const { page } = authenticatedSession
    let removed = false
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: removed
              ? []
              : [
                  {
                    id: "pref_unsynced",
                    broadcaster_user_id: id,
                    category_id: "27471",
                    category_name: "Minecraft",
                    box_art_url: null,
                    created_at: new Date().toISOString(),
                  },
                ],
            global: [
              {
                id: "glob_unsynced",
                category_id: "509658",
                category_name: "Just Chatting",
                box_art_url: null,
                created_at: new Date().toISOString(),
                exclusions: [],
              },
            ],
          },
        }),
      }),
    )
    await page.route("**/api/preferences/channel/pref_unsynced", (route) => {
      removed = true
      return route.fulfill({ status: 204, body: "" })
    })

    await page.goto(`${WEB_URL}/alerts`)
    const row = page.locator(
      `[data-testid="channel-alerts-row"][data-display-name="${id}"]`,
    )
    await expectVisible(row.getByText("Channel not synced"))

    const dialog = await openChannelDialog(page, id)
    expect(await dialog.getByPlaceholder("Add a category").count()).toBe(0)
    expect(await dialog.getByRole("switch").count()).toBe(0)

    const remove = dialog.getByRole("button", { name: "Remove Minecraft" })
    await remove.click()
    await expectVisible(dialog.locator('[data-confirming="true"]'))
    await remove.click()
    await expectVisible(dialog.getByText("No preferences saved."))
    await expectHidden(row)
  })

  it("should show the first five global alerts, toggle the rest and count only listed exceptions", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("showall")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "showallstreamer",
        broadcasterDisplayName: "ShowAllStreamer",
      },
    ])

    const { page } = authenticatedSession
    const globals = Array.from({ length: 7 }, (_, i) => ({
      id: `glob_showall_${i}`,
      category_id: `showall_${i}`,
      category_name: `Showall Category ${i}`,
      box_art_url: null,
      created_at: new Date().toISOString(),
      // One listed exclusion and one for a broadcaster the dialog can't name.
      exclusions:
        i === 0
          ? [
              {
                id: "excl_listed",
                broadcaster_user_id: id,
                created_at: new Date().toISOString(),
              },
              {
                id: "excl_unlisted",
                broadcaster_user_id: broadcasterId("showall_gone"),
                created_at: new Date().toISOString(),
              },
            ]
          : [],
    }))
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { channel: [], global: globals } }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    const rows = page.getByTestId("global-alerts").locator("li")
    await expectVisible(rows.first())
    expect(await rows.count()).toBe(5)
    await expectVisible(rows.first().getByText("Except 1 channel"))

    await page.getByRole("button", { name: "Show all (7)" }).click()
    expect(await rows.count()).toBe(7)
    await page.getByRole("button", { name: "Show fewer" }).click()
    expect(await rows.count()).toBe(5)
  })

  it("should leave nothing armed when the category dialog closes", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [],
            global: [
              {
                id: "glob_disarm",
                category_id: "27471",
                category_name: "Minecraft",
                box_art_url: null,
                created_at: new Date().toISOString(),
                exclusions: [],
              },
            ],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    const dialog = await openCategoryDialog(page, "Minecraft")
    await dialog.getByRole("button", { name: "Remove alert" }).click()
    await expectVisible(
      dialog.getByRole("button", { name: "Tap again to remove" }),
    )
    await dialog.getByRole("button", { name: "Close" }).click()
    await expectHidden(dialog)

    const reopened = await openCategoryDialog(page, "Minecraft")
    await expectVisible(reopened.getByRole("button", { name: "Remove alert" }))
    expect(await reopened.locator('[data-confirming="true"]').count()).toBe(0)
  })

  it("should not overlap exclusion requests when a switch is flipped back while one is in flight", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("overlap_switch")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "overlapswitchstreamer",
        broadcasterDisplayName: "OverlapSwitchStreamer",
      },
    ])
    await seedPreferences({
      global: [
        { categoryId: "overlap_switch_cat", categoryName: "Overlap Switch" },
      ],
    })

    const { page } = authenticatedSession
    await page.goto(`${WEB_URL}/alerts`)
    await page.getByRole("button", { name: "Add channel", exact: true }).click()
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "OverlapSwitchStreamer" })
      .click()
    const dialog = page.getByTestId("channel-dialog")
    const toggle = dialog.getByRole("switch", { name: "Overlap Switch" })
    await expectVisible(toggle)
    await toggle.click()
    await expect
      .poll(() => toggle.getAttribute("aria-disabled"))
      .not.toBe("true")

    // Hold the DELETE that re-includes the channel, then flip back at once.
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const methods: string[] = []
    page.on("request", (req) => {
      if (req.url().includes("/exclusions")) methods.push(req.method())
    })
    await page.route(
      "**/api/preferences/global/*/exclusions/**",
      async (route) => {
        await held
        await route.continue()
      },
    )
    await toggle.click()
    await expect.poll(() => toggle.getAttribute("aria-disabled")).toBe("true")
    await toggle.click({ force: true })
    expect(await toggle.isChecked()).toBe(true)
    expect(methods).toEqual(["DELETE"])

    release()
    await expect
      .poll(() => toggle.getAttribute("aria-disabled"))
      .not.toBe("true")
    expect(methods).toEqual(["DELETE"])
  })

  it("should open the next category dialog with an empty search after removing one", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("resetsearch")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "resetsearchstreamer",
        broadcasterDisplayName: "ResetSearchStreamer",
      },
    ])
    const { page } = authenticatedSession
    let removedA = false
    const pref = (key: string, name: string) => ({
      id: `glob_reset_${key}`,
      category_id: `reset_${key}`,
      category_name: name,
      box_art_url: null,
      created_at: new Date().toISOString(),
      exclusions: [],
    })
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [],
            global: [
              ...(removedA ? [] : [pref("a", "Reset Alpha")]),
              pref("b", "Reset Beta"),
            ],
          },
        }),
      }),
    )
    await page.route("**/api/preferences/global/glob_reset_a", (route) => {
      removedA = true
      return route.fulfill({ status: 204, body: "" })
    })

    await page.goto(`${WEB_URL}/alerts`)
    const dialogA = await openCategoryDialog(page, "Reset Alpha")
    await dialogA
      .getByRole("textbox", { name: "Search followed channels" })
      .fill("zzz")
    await removeGlobalAlert(dialogA)

    const dialogB = await openCategoryDialog(page, "Reset Beta")
    expect(
      await dialogB
        .getByRole("textbox", { name: "Search followed channels" })
        .inputValue(),
    ).toBe("")
  })

  it("should keep another category's dialog open when a slow removal finishes", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession
    let removedA = false
    const pref = (key: string, name: string) => ({
      id: `glob_slow_${key}`,
      category_id: `slow_${key}`,
      category_name: name,
      box_art_url: null,
      created_at: new Date().toISOString(),
      exclusions: [],
    })
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [],
            global: [
              ...(removedA ? [] : [pref("a", "Slow Alpha")]),
              pref("b", "Slow Beta"),
            ],
          },
        }),
      }),
    )
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    await page.route("**/api/preferences/global/glob_slow_a", async (route) => {
      await held
      removedA = true
      await route.fulfill({ status: 204, body: "" })
    })

    await page.goto(`${WEB_URL}/alerts`)
    const dialogA = await openCategoryDialog(page, "Slow Alpha")
    await dialogA.getByRole("button", { name: "Remove alert" }).click()
    await dialogA.getByRole("button", { name: "Tap again to remove" }).click()
    await dialogA.getByRole("button", { name: "Close" }).click()
    await expectHidden(dialogA)

    const dialogB = await openCategoryDialog(page, "Slow Beta")
    // A's pending removal must not disable B's button.
    expect(
      await dialogB.getByRole("button", { name: "Remove alert" }).isEnabled(),
    ).toBe(true)
    const deleted = page.waitForResponse(
      (res) => res.request().method() === "DELETE",
    )
    release()
    await deleted
    await expectVisible(page.locator("[data-sonner-toast]"))
    await expectVisible(dialogB)
  })

  it("should say a muted channel is muted in its dialog, with the switches still usable", async ({
    authenticatedSession,
  }) => {
    const id = broadcasterId("mutedialog")
    await seedFollowedChannels([
      {
        broadcasterUserId: id,
        broadcasterLogin: "mutedialogstreamer",
        broadcasterDisplayName: "MuteDialogStreamer",
      },
    ])
    const { page } = authenticatedSession
    await page.route("**/api/notifications/mutes", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: "mute_dialog",
              broadcaster_user_id: id,
              created_at: new Date().toISOString(),
            },
          ],
        }),
      }),
    )
    await page.route("**/api/preferences", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            channel: [
              {
                id: "pref_mutedialog",
                broadcaster_user_id: id,
                category_id: "27471",
                category_name: "Minecraft",
                box_art_url: null,
                created_at: new Date().toISOString(),
              },
            ],
            global: [
              {
                id: "glob_mutedialog",
                category_id: "27471",
                category_name: "Minecraft",
                box_art_url: null,
                created_at: new Date().toISOString(),
                exclusions: [],
              },
              {
                id: "glob_mutedialog_b",
                category_id: "509658",
                category_name: "Just Chatting",
                box_art_url: null,
                created_at: new Date().toISOString(),
                exclusions: [
                  {
                    id: "excl_mutedialog",
                    broadcaster_user_id: id,
                    created_at: new Date().toISOString(),
                  },
                ],
              },
            ],
          },
        }),
      }),
    )

    await page.goto(`${WEB_URL}/alerts`)
    const dialog = await openChannelDialog(page, "MuteDialogStreamer")
    const rows = dialog.getByTestId("channel-global-alerts").locator("li")
    await expectVisible(
      rows.first().getByText("Channel muted, nothing notifies"),
    )
    await expectVisible(
      rows.nth(1).getByText("Channel muted, nothing notifies"),
    )
    expect(await dialog.getByText("Notifies", { exact: true }).count()).toBe(0)
    expect(
      await dialog
        .getByRole("switch", { name: "Minecraft" })
        .getAttribute("aria-disabled"),
    ).not.toBe("true")
  })
})
