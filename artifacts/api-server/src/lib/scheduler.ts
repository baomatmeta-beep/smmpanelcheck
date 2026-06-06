import { db } from "@workspace/db";
import { profilesTable } from "@workspace/db";
import { isNotNull } from "drizzle-orm";
import { syncOrdersForUser } from "./sync";
import { logger } from "./logger";

const SYNC_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

let schedulerHandle: NodeJS.Timeout | null = null;

async function runSyncAllUsers() {
  logger.info("Scheduler: starting sync for all active users");

  try {
    // Only sync users who have configured an API token
    const profiles = await db
      .select()
      .from(profilesTable)
      .where(isNotNull(profilesTable.smmApiToken));

    if (profiles.length === 0) {
      logger.info("Scheduler: no active users to sync");
      return;
    }

    for (const profile of profiles) {
      try {
        const result = await syncOrdersForUser(profile.userId);
        logger.info(
          { userId: profile.userId, ...result },
          "Scheduler: user sync completed"
        );
      } catch (err) {
        logger.error(
          { err, userId: profile.userId },
          "Scheduler: user sync failed"
        );
      }
    }
  } catch (err) {
    logger.error({ err }, "Scheduler: failed to fetch user list");
  }
}

export function startScheduler() {
  if (schedulerHandle) return;

  logger.info({ intervalMs: SYNC_INTERVAL_MS }, "Auto-sync scheduler started");

  // Run immediately 1 minute after startup, then every 15 minutes
  setTimeout(() => {
    runSyncAllUsers();
    schedulerHandle = setInterval(runSyncAllUsers, SYNC_INTERVAL_MS);
  }, 60 * 1000);
}

export function stopScheduler() {
  if (schedulerHandle) {
    clearInterval(schedulerHandle);
    schedulerHandle = null;
    logger.info("Auto-sync scheduler stopped");
  }
}
