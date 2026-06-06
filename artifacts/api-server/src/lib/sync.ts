import { db } from "@workspace/db";
import { trackedOrdersTable, statusEventsTable, profilesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { fetchOrdersByIds, statusLabel, buildApiConfig } from "./smm";
import { sendTelegramNotification } from "./notify";
import { logger } from "./logger";

export async function syncOrdersForUser(userId = "default"): Promise<{
  updated: number;
  unchanged: number;
  errors: number;
}> {
  const profileRows = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1);

  const apiConfig = buildApiConfig(profileRows[0] ?? {});

  const orders = await db
    .select()
    .from(trackedOrdersTable)
    .where(and(eq(trackedOrdersTable.userId, userId)));

  if (orders.length === 0) {
    return { updated: 0, unchanged: 0, errors: 0 };
  }

  const orderIds = orders.map((o) => o.orderId);

  const chunkSize = 100;
  const chunks: number[][] = [];
  for (let i = 0; i < orderIds.length; i += chunkSize) {
    chunks.push(orderIds.slice(i, i + chunkSize));
  }

  let updated = 0;
  let unchanged = 0;
  let errors = 0;

  for (const chunk of chunks) {
    const apiData = await fetchOrdersByIds(chunk, apiConfig);

    for (const order of orders.filter((o) => chunk.includes(o.orderId))) {
      const apiOrder = apiData[String(order.orderId)];
      if (!apiOrder) {
        errors++;
        continue;
      }

      const newStatus = Number(apiOrder.status);
      const oldStatus = order.status;

      if (newStatus !== oldStatus) {
        await db
          .update(trackedOrdersTable)
          .set({
            status: newStatus,
            charge: apiOrder.charge,
            remains: apiOrder.remains,
            startCount: apiOrder.start_count,
            link: apiOrder.link,
            quantity: apiOrder.quantity,
            lastCheckedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(trackedOrdersTable.id, order.id));

        await db.insert(statusEventsTable).values({
          userId,
          orderId: order.orderId,
          oldStatus,
          newStatus,
          source: "cron",
        });

        await sendTelegramNotification(order.orderId, oldStatus, newStatus, userId);
        updated++;
      } else {
        await db
          .update(trackedOrdersTable)
          .set({ lastCheckedAt: new Date(), updatedAt: new Date() })
          .where(eq(trackedOrdersTable.id, order.id));
        unchanged++;
      }
    }

    if (chunks.indexOf(chunk) < chunks.length - 1) {
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  logger.info({ updated, unchanged, errors, apiType: apiConfig.apiType }, "Sync completed");
  return { updated, unchanged, errors };
}
