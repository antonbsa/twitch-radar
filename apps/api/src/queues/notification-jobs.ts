import type { Database } from "../db"
import type { AppConfig } from "../env"
import { recordFailure } from "../lib/alerting"
import { logger, serializeError } from "../lib/logger"
import { deliverNotification } from "../features/notifications/deliver"
import type { NotificationJobMessage } from "../features/notifications/types"
import { retryDelaySeconds } from "./retry"

export async function consumeNotificationJobs(
  batch: MessageBatch,
  db: Database,
  config: AppConfig,
): Promise<void> {
  for (const message of batch.messages) {
    try {
      await deliverNotification(
        db,
        config,
        message.body as NotificationJobMessage,
      )
      message.ack()
    } catch (error) {
      // Send outcomes and D1 writes after the claim never throw
      // (deliverNotification resolves or logs them) — a throw here means
      // nothing was sent, and the retry sends only if the row is still
      // pending (a claim that committed with a lost response no-ops).
      logger.error("Notification job failed", {
        deliveryId: (message.body as NotificationJobMessage).deliveryId,
        ...serializeError(error),
      })
      recordFailure("Notification job failed", error)
      message.retry({ delaySeconds: retryDelaySeconds(message.attempts) })
    }
  }
}
