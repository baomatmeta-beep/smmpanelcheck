import { Router } from "express";
import { db } from "@workspace/db";
import { profilesTable, trackedOrdersTable, statusEventsTable } from "@workspace/db";
import { clerkClient } from "@clerk/express";
import { desc, sql, eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { requireAdmin } from "../middlewares/requireAuth";
import { syncOrdersForUser } from "../lib/sync";

const router = Router();

router.use(requireAdmin);

// System overview
router.get("/admin/stats", async (req, res) => {
  try {
    const [totalUsers, totalOrders, totalEvents] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(profilesTable),
      db.select({ count: sql<number>`count(*)` }).from(trackedOrdersTable),
      db.select({ count: sql<number>`count(*)` }).from(statusEventsTable),
    ]);

    res.json({
      totalUsers: Number(totalUsers[0].count),
      totalOrders: Number(totalOrders[0].count),
      totalEvents: Number(totalEvents[0].count),
    });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to get stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

// List all users (enriched with Clerk info + webhookToken for cron URLs)
router.get("/admin/users", async (req, res) => {
  try {
    const profiles = await db
      .select()
      .from(profilesTable)
      .orderBy(desc(profilesTable.createdAt));

    const orderCounts = await db
      .select({ userId: trackedOrdersTable.userId, count: sql<number>`count(*)` })
      .from(trackedOrdersTable)
      .groupBy(trackedOrdersTable.userId);

    const countMap = Object.fromEntries(orderCounts.map((r) => [r.userId, Number(r.count)]));

    const enriched = await Promise.all(
      profiles.map(async (p) => {
        let email = "";
        let name = "";
        try {
          const clerkUser = await clerkClient.users.getUser(p.userId);
          email =
            clerkUser.emailAddresses.find((e: any) => e.id === clerkUser.primaryEmailAddressId)
              ?.emailAddress ?? "";
          name = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ");
        } catch {
          // userId may not exist in Clerk (legacy "default" user)
        }
        return {
          userId: p.userId,
          email,
          name,
          hasApiToken: !!p.smmApiToken,
          apiType: p.apiType,
          apiBaseUrl: p.apiBaseUrl,
          orderCount: countMap[p.userId] ?? 0,
          createdAt: p.createdAt,
          webhookToken: p.webhookToken, // included for cron URL generation
        };
      })
    );

    res.json({ users: enriched });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to list users");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Force sync a specific user
router.post("/admin/users/:userId/sync", async (req, res) => {
  try {
    const { userId } = req.params;
    const result = await syncOrdersForUser(userId);
    res.json({ ...result, syncedAt: new Date() });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to force sync user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Regenerate webhook token for a specific user
router.post("/admin/users/:userId/regen-token", async (req, res) => {
  try {
    const { userId } = req.params;

    // Ensure profile exists
    const existing = await db
      .select()
      .from(profilesTable)
      .where(eq(profilesTable.userId, userId))
      .limit(1);

    const newToken = randomBytes(32).toString("hex");

    if (existing.length > 0) {
      await db
        .update(profilesTable)
        .set({ webhookToken: newToken, updatedAt: new Date() })
        .where(eq(profilesTable.userId, userId));
    } else {
      await db.insert(profilesTable).values({ userId, webhookToken: newToken });
    }

    req.log.info({ userId }, "Admin: regenerated webhook token");
    res.json({ ok: true, webhookToken: newToken });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to regen token");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Recent events across all users
router.get("/admin/events", async (req, res) => {
  try {
    const events = await db
      .select()
      .from(statusEventsTable)
      .orderBy(desc(statusEventsTable.createdAt))
      .limit(50);

    res.json({ events });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to get events");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as adminRouter };
