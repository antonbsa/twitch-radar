import { mkdtempSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { getPlatformProxy, type PlatformProxy } from "wrangler"
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import { applyLocalMigrations } from "../shared/setup/process-lifecycle"
import { Database } from "../../apps/api/src/db"
import { deliverNotification } from "../../apps/api/src/features/notifications/deliver"
import type { NotificationJobMessage } from "../../apps/api/src/features/notifications/types"
import type { AppConfig } from "../../apps/api/src/env"
import { sendWebPush } from "../../apps/api/src/features/push/web-push"

vi.mock("../../apps/api/src/features/push/web-push", () => ({
  sendWebPush: vi.fn(),
}))

// Two jobs for one delivery overlapping, or a write failing after the send,
// is timing between deliverNotification's own steps, which HTTP can't trigger,
// so this runs in-process against a real local D1 (tests/api/AGENTS.md).

const REPO_ROOT = resolve(__dirname, "../..")
const NOW = new Date().toISOString()
const config = {} as AppConfig
const message: NotificationJobMessage = {
  deliveryId: "ndel_1",
  userId: "usr_1",
  payload: {
    titleKey: "t",
    params: {},
    lang: "en",
    url: "/channels",
    broadcasterUserId: "200",
    categoryId: "27471",
  },
}

let proxy: PlatformProxy<{ DB: D1Database }>
let persistDir: string
let d1: D1Database
let db: Database

beforeAll(async () => {
  persistDir = mkdtempSync(join(tmpdir(), "delivery-claim-"))
  await applyLocalMigrations(REPO_ROOT, persistDir)
  proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: join(REPO_ROOT, "apps/api/wrangler.jsonc"),
    // `wrangler --persist-to <dir>` writes under <dir>/v3; the proxy wants that root.
    persist: { path: join(persistDir, "v3") },
  })
  d1 = proxy.env.DB
  // Fail loudly if the proxy's D1 isn't the one the migrations went to.
  const { results } = await d1
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all<{ name: string }>()
  expect(results.map((r) => r.name)).toContain("notification_deliveries")
  db = new Database(d1)
  await d1
    .prepare(
      "INSERT INTO users (id, twitch_user_id, twitch_login, twitch_display_name, created_at, updated_at) VALUES ('usr_1', 't_1', 'viewer', 'Viewer', ?1, ?1)",
    )
    .bind(NOW)
    .run()
})

afterAll(async () => {
  await proxy.dispose()
  rmSync(persistDir, { recursive: true, force: true })
})

async function seed(status: string, subscriptions = 1) {
  await d1.exec("DELETE FROM notification_deliveries")
  await d1.exec("DELETE FROM push_subscriptions")
  await d1
    .prepare(
      "INSERT INTO notification_deliveries (id, user_id, broadcaster_user_id, category_id, trigger_type, stream_id, status, created_at) VALUES ('ndel_1', 'usr_1', '200', '27471', 'stream_started_in_category', 's1', ?1, ?2)",
    )
    .bind(status, NOW)
    .run()
  for (let i = 1; i <= subscriptions; i++) {
    await d1
      .prepare(
        "INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at, updated_at) VALUES (?1, 'usr_1', ?2, 'k', 'a', ?3, ?3)",
      )
      .bind(`psub_${i}`, `https://push.example/${i}`, NOW)
      .run()
  }
}

async function statusOf(): Promise<string | undefined> {
  const row = await d1
    .prepare("SELECT status FROM notification_deliveries WHERE id = 'ndel_1'")
    .first<{ status: string }>()
  return row?.status
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.mocked(sendWebPush).mockReset()
  vi.mocked(sendWebPush).mockResolvedValue({ ok: true, status: 201 })
})

describe("delivery claim (ADR 0034)", () => {
  it("should send once when two jobs for one delivery overlap", async () => {
    await seed("pending")
    vi.mocked(sendWebPush).mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
      return { ok: true, status: 201 }
    })

    await Promise.all([
      deliverNotification(db, config, message),
      deliverNotification(db, config, message),
    ])

    expect(sendWebPush).toHaveBeenCalledTimes(1)
    expect(await statusOf()).toBe("sent")
  })

  it("should not send again on a later job after markSent failed", async () => {
    await seed("pending")
    vi.spyOn(db.notificationDeliveries, "markSent").mockRejectedValue(
      new Error("d1 down"),
    )

    await deliverNotification(db, config, message)
    await deliverNotification(db, config, message)

    expect(sendWebPush).toHaveBeenCalledTimes(1)
    expect(await statusOf()).toBe("sending")
  })

  it("should not send again on a later job after the revoke write failed", async () => {
    await seed("pending", 2)
    vi.mocked(sendWebPush).mockResolvedValueOnce({
      ok: false,
      status: 410,
      endpointGone: true,
      error: "gone",
    })
    vi.spyOn(db.pushSubscriptions, "revoke").mockRejectedValue(
      new Error("d1 down"),
    )

    await deliverNotification(db, config, message)
    await deliverNotification(db, config, message)

    expect(sendWebPush).toHaveBeenCalledTimes(2)
    expect(await statusOf()).toBe("sent")
  })

  it("should send nothing and stay pending when the claim fails before it writes", async () => {
    await seed("pending")
    vi.spyOn(
      db.notificationDeliveries,
      "claimForSending",
    ).mockRejectedValueOnce(new Error("d1 down"))

    await expect(deliverNotification(db, config, message)).rejects.toThrow(
      "d1 down",
    )
    expect(sendWebPush).not.toHaveBeenCalled()
    expect(await statusOf()).toBe("pending")

    await deliverNotification(db, config, message)
    expect(sendWebPush).toHaveBeenCalledTimes(1)
    expect(await statusOf()).toBe("sent")
  })

  it("should send nothing and stay sending when the claim commits but its response is lost", async () => {
    await seed("pending")
    const claim = db.notificationDeliveries.claimForSending.bind(
      db.notificationDeliveries,
    )
    vi.spyOn(
      db.notificationDeliveries,
      "claimForSending",
    ).mockImplementationOnce(async (id) => {
      await claim(id)
      throw new Error("response lost")
    })

    await expect(deliverNotification(db, config, message)).rejects.toThrow(
      "response lost",
    )
    await deliverNotification(db, config, message)

    expect(sendWebPush).not.toHaveBeenCalled()
    expect(await statusOf()).toBe("sending")
  })

  it("should no-op a job for a delivery in sending", async () => {
    await seed("sending")

    await deliverNotification(db, config, message)

    expect(sendWebPush).not.toHaveBeenCalled()
    expect(await statusOf()).toBe("sending")
  })

  it("should skip once when the user has no active subscriptions", async () => {
    await seed("pending", 0)

    await Promise.all([
      deliverNotification(db, config, message),
      deliverNotification(db, config, message),
    ])

    expect(sendWebPush).not.toHaveBeenCalled()
    expect(await statusOf()).toBe("skipped")
  })

  it("should leave the delivery pending when a read before the claim fails", async () => {
    await seed("pending")
    vi.spyOn(db.pushSubscriptions, "listActiveByUserId").mockRejectedValueOnce(
      new Error("d1 down"),
    )

    await expect(deliverNotification(db, config, message)).rejects.toThrow()
    expect(await statusOf()).toBe("pending")

    await deliverNotification(db, config, message)
    expect(sendWebPush).toHaveBeenCalledTimes(1)
    expect(await statusOf()).toBe("sent")
  })
})
