import { Router } from "express";
import { db } from "@workspace/db";
import { profilesTable, trackedOrdersTable, statusEventsTable } from "@workspace/db";
import { clerkClient } from "@clerk/express";
import { desc, sql, eq, lt, and } from "drizzle-orm";
import { randomBytes } from "crypto";
import { requireAdmin } from "../middlewares/requireAuth";
import { syncOrdersForUser } from "../lib/sync";

const router = Router();

router.use(requireAdmin);

// System overview stats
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

// Detailed DB stats for cleanup UI
router.get("/admin/db/stats", async (req, res) => {
  try {
    const [orderCount, eventCount, profileCount, oldestEvent, newestEvent, oldestOrder] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(trackedOrdersTable),
      db.select({ count: sql<number>`count(*)` }).from(statusEventsTable),
      db.select({ count: sql<number>`count(*)` }).from(profilesTable),
      db.select({ createdAt: statusEventsTable.createdAt })
        .from(statusEventsTable)
        .orderBy(statusEventsTable.createdAt)
        .limit(1),
      db.select({ createdAt: statusEventsTable.createdAt })
        .from(statusEventsTable)
        .orderBy(desc(statusEventsTable.createdAt))
        .limit(1),
      db.select({ createdAt: trackedOrdersTable.createdAt })
        .from(trackedOrdersTable)
        .orderBy(trackedOrdersTable.createdAt)
        .limit(1),
    ]);

    // Estimate sizes (rough: ~200 bytes per event, ~500 bytes per order)
    const eventsCount = Number(eventCount[0].count);
    const ordersCount = Number(orderCount[0].count);
    const estimatedSizeKb = Math.round((eventsCount * 200 + ordersCount * 500) / 1024);

    res.json({
      events: {
        count: eventsCount,
        oldest: oldestEvent[0]?.createdAt ?? null,
        newest: newestEvent[0]?.createdAt ?? null,
      },
      orders: {
        count: ordersCount,
        oldest: oldestOrder[0]?.createdAt ?? null,
      },
      profiles: { count: Number(profileCount[0].count) },
      estimatedSizeKb,
    });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to get db stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Run database cleanup — delete old status events
router.post("/admin/db/cleanup", async (req, res) => {
  try {
    const { daysToKeep = 30, userId } = req.body as { daysToKeep?: number; userId?: string };

    if (daysToKeep < 1 || daysToKeep > 365) {
      res.status(400).json({ error: "daysToKeep phải từ 1 đến 365" });
      return;
    }

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    // Count before deletion
    const [beforeCount] = await db
      .select({ count: sql<number>`count(*)` })
      .from(statusEventsTable)
      .where(
        userId
          ? and(lt(statusEventsTable.createdAt, cutoffDate), eq(statusEventsTable.userId, userId))
          : lt(statusEventsTable.createdAt, cutoffDate)
      );

    const deleted = await db
      .delete(statusEventsTable)
      .where(
        userId
          ? and(lt(statusEventsTable.createdAt, cutoffDate), eq(statusEventsTable.userId, userId))
          : lt(statusEventsTable.createdAt, cutoffDate)
      );

    const deletedCount = Number(beforeCount.count);
    req.log.info({ deletedCount, daysToKeep, userId }, "Admin: db cleanup completed");

    res.json({
      ok: true,
      deletedEvents: deletedCount,
      cutoffDate,
      daysToKeep,
    });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to run cleanup");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Delete ALL data for a specific user (orders + events + profile)
router.delete("/admin/users/:userId/data", async (req, res) => {
  try {
    const { userId } = req.params;
    const { keepProfile = true } = req.query;

    // Count before
    const [[ordersBefore], [eventsBefore]] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(trackedOrdersTable).where(eq(trackedOrdersTable.userId, userId)),
      db.select({ count: sql<number>`count(*)` }).from(statusEventsTable).where(eq(statusEventsTable.userId, userId)),
    ]);

    // Delete in order: events first, then orders
    await db.delete(statusEventsTable).where(eq(statusEventsTable.userId, userId));
    await db.delete(trackedOrdersTable).where(eq(trackedOrdersTable.userId, userId));

    if (keepProfile !== "true") {
      await db.delete(profilesTable).where(eq(profilesTable.userId, userId));
    }

    req.log.info({ userId, orders: Number(ordersBefore.count), events: Number(eventsBefore.count) }, "Admin: deleted user data");

    res.json({
      ok: true,
      deletedOrders: Number(ordersBefore.count),
      deletedEvents: Number(eventsBefore.count),
    });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to delete user data");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get single user's full profile
router.get("/admin/users/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const [profile] = await db
      .select()
      .from(profilesTable)
      .where(eq(profilesTable.userId, userId))
      .limit(1);

    if (!profile) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    let email = "";
    let name = "";
    try {
      const clerkUser = await clerkClient.users.getUser(userId);
      email = clerkUser.emailAddresses.find((e: any) => e.id === clerkUser.primaryEmailAddressId)?.emailAddress ?? "";
      name = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ");
    } catch { /* not found in Clerk */ }

    const [[orderCount], [eventCount]] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(trackedOrdersTable).where(eq(trackedOrdersTable.userId, userId)),
      db.select({ count: sql<number>`count(*)` }).from(statusEventsTable).where(eq(statusEventsTable.userId, userId)),
    ]);

    res.json({
      userId: profile.userId,
      email,
      name,
      smmApiToken: profile.smmApiToken,
      apiType: profile.apiType,
      apiBaseUrl: profile.apiBaseUrl,
      webhookToken: profile.webhookToken,
      hasApiToken: !!profile.smmApiToken,
      orderCount: Number(orderCount.count),
      eventCount: Number(eventCount.count),
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to get user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Update user profile fields
router.patch("/admin/users/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const { smmApiToken, apiType, apiBaseUrl } = req.body as {
      smmApiToken?: string | null;
      apiType?: string;
      apiBaseUrl?: string;
    };

    const updates: Partial<{ smmApiToken: string | null; apiType: string; apiBaseUrl: string; updatedAt: Date }> = {
      updatedAt: new Date(),
    };
    if (smmApiToken !== undefined) updates.smmApiToken = smmApiToken || null;
    if (apiType !== undefined) updates.apiType = apiType;
    if (apiBaseUrl !== undefined) updates.apiBaseUrl = apiBaseUrl;

    const existing = await db.select().from(profilesTable).where(eq(profilesTable.userId, userId)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    await db.update(profilesTable).set(updates).where(eq(profilesTable.userId, userId));

    req.log.info({ userId, fields: Object.keys(updates) }, "Admin: updated user profile");
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to update user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Fully delete user — profile + all data
router.delete("/admin/users/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    const [[orderCount], [eventCount]] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(trackedOrdersTable).where(eq(trackedOrdersTable.userId, userId)),
      db.select({ count: sql<number>`count(*)` }).from(statusEventsTable).where(eq(statusEventsTable.userId, userId)),
    ]);

    await db.delete(statusEventsTable).where(eq(statusEventsTable.userId, userId));
    await db.delete(trackedOrdersTable).where(eq(trackedOrdersTable.userId, userId));
    await db.delete(profilesTable).where(eq(profilesTable.userId, userId));

    req.log.info({ userId }, "Admin: fully deleted user");
    res.json({
      ok: true,
      deletedOrders: Number(orderCount.count),
      deletedEvents: Number(eventCount.count),
    });
  } catch (err) {
    req.log.error({ err }, "Admin: failed to delete user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// List all users (enriched with Clerk info + webhookToken)
router.get("/admin/users", async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? "1", 10));
    const perPage = Math.min(50, Math.max(1, parseInt(req.query.per_page as string ?? "20", 10)));
    const offset = (page - 1) * perPage;

    const [profiles, [totalRow]] = await Promise.all([
      db
        .select()
        .from(profilesTable)
        .orderBy(desc(profilesTable.createdAt))
        .limit(perPage)
        .offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(profilesTable),
    ]);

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
          // userId may not exist in Clerk (e.g. legacy "default" user)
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
          webhookToken: p.webhookToken,
        };
      })
    );

    res.json({
      users: enriched,
      total: Number(totalRow.count),
      page,
      perPage,
    });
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

// Regenerate webhook token for a user
router.post("/admin/users/:userId/regen-token", async (req, res) => {
  try {
    const { userId } = req.params;
    const existing = await db.select().from(profilesTable).where(eq(profilesTable.userId, userId)).limit(1);
    const newToken = randomBytes(32).toString("hex");

    if (existing.length > 0) {
      await db.update(profilesTable).set({ webhookToken: newToken, updatedAt: new Date() }).where(eq(profilesTable.userId, userId));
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
