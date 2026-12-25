import type { Page, Route } from "playwright"
import { afterAll, beforeAll, describe, expect } from "vitest"
import { resetState } from "./orchestrator/test-seam-client"
import { WEB_URL } from "./setup/browser"
import { it } from "./setup/fixtures"
import { expectVisible } from "./setup/assertions"
import { preventLinkNavigation } from "./setup/navigation"

const serverError = {
  error: { code: "internal_error", message: "boom", requestId: "t" },
}

const failMe = (page: Page, mode: "500" | "offline" = "500") =>
  page.route("**/api/me", (route) =>
    mode === "500"
      ? route.fulfill({ status: 500, json: serverError })
      : route.abort("internetdisconnected"),
  )

describe("Auth gate", () => {
  beforeAll(async () => {
    await resetState()
  })

  afterAll(async () => {
    await resetState()
  })

  it("should redirect to /login and hide the tab bar without a session cookie", async ({
    guestSession,
  }) => {
    const { page } = guestSession

    await page.goto(WEB_URL)
    await page.waitForURL("**/login")

    await expectVisible(page.getByRole("heading", { name: "Twitch Radar" }))
    await expect.poll(() => page.getByRole("navigation").count()).toBe(0)
  })

  it("should show a pending state on Connect with Twitch as soon as it is clicked", async ({
    guestSession,
  }) => {
    const { page } = guestSession
    await page.goto(`${WEB_URL}/login`)
    const connect = page.locator(`a[href="/api/auth/twitch/start"]`)
    expect(await connect.getAttribute("aria-busy")).toBe("false")
    expect(await connect.getAttribute("href")).toBe("/api/auth/twitch/start")

    await preventLinkNavigation(page, "/api/auth/twitch/start")
    await connect.click()
    await expect.poll(() => connect.getAttribute("aria-busy")).toBe("true")
    expect(await connect.getAttribute("aria-disabled")).toBe("true")
    await expectVisible(page.getByRole("link", { name: "Connecting…" }))
  })

  it("should land on /channels with the tab bar visible when a seeded session cookie is present", async ({
    authenticatedSession,
  }) => {
    const { page } = authenticatedSession

    await page.goto(WEB_URL)
    await page.waitForURL("**/channels")

    const nav = page.getByRole("navigation")
    await expectVisible(nav)
    await expectVisible(nav.getByText("Channels"))
    await expectVisible(nav.getByText("Alerts"))
    await expectVisible(nav.getByText("Account"))
  })

  describe("when GET /me fails", () => {
    const retryButton = (page: Page) =>
      page.getByRole("button", { name: "Try again" })

    it("should stay off /login and show the error state on a 500", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await failMe(page)

      await page.goto(WEB_URL)

      await expectVisible(retryButton(page))
      expect(new URL(page.url()).pathname).not.toBe("/login")
      await expect.poll(() => page.getByRole("navigation").count()).toBe(0)
    })

    it("should stay off /login on a network failure and recover with the button", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await failMe(page, "offline")

      await page.goto(WEB_URL)
      await expectVisible(retryButton(page))
      expect(new URL(page.url()).pathname).not.toBe("/login")

      await page.unroute("**/api/me")
      await retryButton(page).click()

      await page.waitForURL("**/channels")
      await expectVisible(page.getByRole("navigation"))
    })

    it("should recover on the online event without a reload", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await failMe(page, "offline")
      await page.goto(WEB_URL)
      await expectVisible(retryButton(page))

      await page.unroute("**/api/me")
      await page.evaluate(() => window.dispatchEvent(new Event("online")))

      await page.waitForURL("**/channels")
    })

    it("should recover when the app returns to the foreground", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await failMe(page)
      await page.goto(WEB_URL)
      await expectVisible(retryButton(page))

      await page.unroute("**/api/me")
      await page.evaluate(() => {
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          get: () => "visible",
        })
        document.dispatchEvent(new Event("visibilitychange"))
      })

      await page.waitForURL("**/channels")
    })

    it("should show real copy offline and after recovery when the catalog fails too", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await failMe(page, "offline")
      await page.route("**/locales/*.json", (route) =>
        route.abort("internetdisconnected"),
      )

      await page.goto(WEB_URL)
      await expectVisible(retryButton(page))
      expect(await page.getByRole("alert").textContent()).not.toContain(
        "session.",
      )

      await page.unroute("**/api/me")
      await page.unroute("**/locales/*.json")
      await retryButton(page).click()

      await page.waitForURL("**/channels")
      await expectVisible(page.getByRole("navigation").getByText("Channels"))
    })

    it("should reload a non-English catalog that fell back to English", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await page.addInitScript(() => localStorage.setItem("language", "pt-BR"))
      await failMe(page, "offline")
      await page.route("**/locales/*.json", (route) =>
        route.abort("internetdisconnected"),
      )
      await page.goto(WEB_URL)
      await expectVisible(retryButton(page))

      await page.unroute("**/api/me")
      await page.unroute("**/locales/*.json")
      await page.route("**/api/me", async (route) => {
        const res = await route.fetch()
        const body = (await res.json()) as { data: { language: string } }
        body.data.language = "pt-BR"
        await route.fulfill({ response: res, json: body })
      })
      await retryButton(page).click()

      await page.waitForURL("**/channels")
      await expectVisible(page.getByRole("navigation").getByText("Canais"))
    })

    it("should let a recovery trigger supersede a pending first request", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      let held: Route | undefined
      let calls = 0
      await page.route("**/api/me", (route) => {
        calls += 1
        if (calls === 1) {
          held = route
          return
        }
        return route.continue()
      })

      await page.goto(WEB_URL)
      await expect.poll(() => held !== undefined).toBe(true)
      await page.evaluate(() => window.dispatchEvent(new Event("online")))
      await page.waitForURL("**/channels")
      await expectVisible(page.getByRole("navigation"))

      await held?.abort("internetdisconnected")
      await new Promise((resolve) => setTimeout(resolve, 500))

      expect(new URL(page.url()).pathname).toBe("/channels")
      await expectVisible(page.getByRole("navigation"))
    })

    it("should show the error state instead of the login screen on /login", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await failMe(page)

      await page.goto(`${WEB_URL}/login`)

      await expectVisible(retryButton(page))
      await expect.poll(() => page.getByRole("heading").count()).toBe(0)
    })

    it("should still redirect to /login on a 401", async ({
      authenticatedSession,
    }) => {
      const { page } = authenticatedSession
      await page.route("**/api/me", (route) =>
        route.fulfill({
          status: 401,
          json: {
            error: { code: "unauthorized", message: "no", requestId: "t" },
          },
        }),
      )

      await page.goto(WEB_URL)

      await page.waitForURL("**/login")
    })
  })
})
