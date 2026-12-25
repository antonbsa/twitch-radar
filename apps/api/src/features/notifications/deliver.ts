import type { AppConfig } from "../../env"
import type { Database } from "../../db"
import { recordFailure } from "../../lib/alerting"
import { logger, serializeError } from "../../lib/logger"
import type { NotificationJobMessage } from "./types"
import { sendWebPush } from "../push/web-push"

/**
 * Sends one staged delivery (ADR 0034): pushes the payload to every active
 * subscription the user has and resolves the delivery row to a terminal
 * status. The delivery is claimed (`pending` → `sending`) before anything
 * goes out and only the job that wins the claim proceeds, so a duplicate,
 * replayed or concurrent job no-ops and the enqueue side is safe to
 * over-produce.
 *
 * Send outcomes (ADR 0035):
 * - any subscription accepted → `sent` (records the first accepting one).
 * - 404/410 or undecodable keys → that subscription is revoked (ADR 0027).
 * - no subscription accepted → `failed` with per-endpoint error context.
 * - no active subscriptions at all → `skipped`.
 * There is no automatic retry: a category alert delivered late is worse
 * than one missed, and retrying after a partial success would double-notify.
 * For the same reason a D1 write that fails after the claim is logged and
 * swallowed, never thrown, and the row stays `sending`: nothing re-sends it.
 */
export async function deliverNotification(
  db: Database,
  config: AppConfig,
  message: NotificationJobMessage,
): Promise<void> {
  // Reads that can throw come before the claim, so a D1 error there leaves
  // the delivery `pending` and the queue retry still safe.
  const delivery = await db.notificationDeliveries.findById(message.deliveryId)
  if (!delivery) return
  if (delivery.status === "sending") {
    // Another job holds it (a concurrent duplicate) or a past one died after
    // its claim; either way nothing is sent, so leave a trace for the latter.
    logger.warn("Notification delivery already claimed, not sending", {
      deliveryId: delivery.id,
    })
  }
  if (delivery.status !== "pending") return

  const subscriptions = await db.pushSubscriptions.listActiveByUserId(
    message.userId,
  )

  if (!(await db.notificationDeliveries.claimForSending(delivery.id))) return

  // A write failing after the claim is logged and swallowed, never thrown.
  const writeOutcome = async (write: () => Promise<void>): Promise<void> => {
    try {
      await write()
    } catch (error) {
      reportPostClaimFailure(
        "Notification delivery status write failed",
        error,
        { deliveryId: delivery.id, userId: message.userId },
      )
    }
  }

  if (subscriptions.length === 0) {
    await writeOutcome(() =>
      db.notificationDeliveries.markSkipped(
        delivery.id,
        "no_active_push_subscriptions",
      ),
    )
    return
  }

  const payload = JSON.stringify(message.payload)
  // Snooze reminders get their own topic so a pending reminder and a newer
  // alert for the same broadcaster don't replace each other.
  const topic =
    delivery.trigger_type === "snooze_reminder"
      ? `snooze-${message.payload.broadcasterUserId}`
      : message.payload.broadcasterUserId
  const now = new Date().toISOString()
  let sentSubscriptionId: string | null = null
  const errors: string[] = []

  for (const subscription of subscriptions) {
    const result = await sendWebPush(config, subscription, payload, topic)
    if (result.ok) {
      sentSubscriptionId ??= subscription.id
      continue
    }
    errors.push(`${subscription.id}: ${result.error}`)
    if (result.endpointGone) {
      try {
        await db.pushSubscriptions.revoke(subscription.id, now)
        logger.warn("Revoked invalid push subscription", {
          pushSubscriptionId: subscription.id,
          userId: message.userId,
          status: result.status,
        })
      } catch (error) {
        reportPostClaimFailure("Push subscription revoke failed", error, {
          deliveryId: delivery.id,
          pushSubscriptionId: subscription.id,
        })
      }
    }
  }

  await writeOutcome(async () => {
    if (sentSubscriptionId) {
      await db.notificationDeliveries.markSent(
        delivery.id,
        sentSubscriptionId,
        now,
      )
      logger.info("Notification delivered", {
        deliveryId: delivery.id,
        userId: message.userId,
        sentSubscriptionId,
      })
      return
    }

    await db.notificationDeliveries.markFailed(delivery.id, errors.join("; "))
    logger.error("Notification delivery failed", {
      deliveryId: delivery.id,
      userId: message.userId,
      errors,
    })
  })
}

function reportPostClaimFailure(
  message: string,
  error: unknown,
  fields: Record<string, unknown>,
): void {
  logger.error(message, { ...fields, ...serializeError(error) })
  recordFailure(message, error)
}
