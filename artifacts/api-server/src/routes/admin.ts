import { Router } from "express";
import { db } from "@workspace/db";
import { profilesTable, trackedOrdersTable, statusEventsTable } from "@workspace/db";
import { clerkClient } from "@clerk/express";
import { desc, sql, eq } from "drizzle-orm";
import { requireAdmin } from "../middlewares/requireAuth";
import { syncOrdersForUser } from "../lib/sync";

const router = Router();

// All admin routes are protected by requireAdmin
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

// List all users (with their profile info from Clerk + DB)
router.get("/admin/users", async (req, res) => {
  try {
    const profiles = await db
      .select()
      .from(profilesTable)
      .orderBy(desc(profilesTable.createdAt));

    // Get order counts per user
    const orderCounts = await db
      .select({ userId: trackedOrdersTable.userId, count: sql<number>`count(*)` })
      .from(trackedOrdersTable)
      .groupBy(trackedOrdersTable.userId);

    const countMap = Object.fromEntries(orderCounts.map((r) => [r.userId, Number(r.count)]));

    // Enrich with Clerk user info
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
