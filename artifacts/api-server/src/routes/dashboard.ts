import { Router } from "express";
import { db } from "@workspace/db";
import { trackedOrdersTable, statusEventsTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { statusLabel } from "../lib/smm";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

router.get("/dashboard", requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  try {
    const [totalResult, statusCounts, recentEvents, lastChecked] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(trackedOrdersTable)
        .where(eq(trackedOrdersTable.userId, userId)),

      db
        .select({ status: trackedOrdersTable.status, count: sql<number>`count(*)` })
        .from(trackedOrdersTable)
        .where(eq(trackedOrdersTable.userId, userId))
        .groupBy(trackedOrdersTable.status)
        .orderBy(trackedOrdersTable.status),

      db
        .select()
        .from(statusEventsTable)
        .where(eq(statusEventsTable.userId, userId))
        .orderBy(desc(statusEventsTable.createdAt))
        .limit(10),

      db
        .select({ lastCheckedAt: trackedOrdersTable.lastCheckedAt })
        .from(trackedOrdersTable)
        .where(eq(trackedOrdersTable.userId, userId))
        .orderBy(desc(trackedOrdersTable.lastCheckedAt))
        .limit(1),
    ]);

    res.json({
      totalOrders: Number(totalResult[0].count),
      byStatus: statusCounts.map((s) => ({
        status: s.status,
        statusLabel: statusLabel(s.status),
        count: Number(s.count),
      })),
      recentEvents,
      lastSyncedAt: lastChecked[0]?.lastCheckedAt ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get dashboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as dashboardRouter };
