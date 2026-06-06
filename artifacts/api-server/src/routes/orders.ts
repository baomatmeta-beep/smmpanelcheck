import { Router } from "express";
import { db } from "@workspace/db";
import { trackedOrdersTable, statusEventsTable, profilesTable } from "@workspace/db";
import { AddOrderBody, ListOrdersQueryParams, GetOrderParams, RemoveOrderParams, RefreshOrderParams } from "@workspace/api-zod";
import { eq, and, desc, ilike, sql } from "drizzle-orm";
import { fetchOrdersByIds, statusLabel, buildApiConfig } from "../lib/smm";
import { syncOrdersForUser } from "../lib/sync";
import { sendTelegramNotification } from "../lib/notify";
import { logger } from "../lib/logger";
import { requireAuth } from "../middlewares/requireAuth";

const router = Router();

async function getApiConfig(userId: string) {
  const profileRows = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1);
  return buildApiConfig(profileRows[0] ?? {});
}

router.get("/orders", requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  try {
    const parsed = ListOrdersQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid query params" });
      return;
    }

    const { status, search, page = 1, per_page = 20 } = parsed.data;
    const offset = (page - 1) * per_page;

    const conditions = [eq(trackedOrdersTable.userId, userId)];
    if (status !== null && status !== undefined) {
      conditions.push(eq(trackedOrdersTable.status, status));
    }
    if (search) {
      const searchNum = parseInt(search, 10);
      if (!isNaN(searchNum)) {
        conditions.push(eq(trackedOrdersTable.orderId, searchNum));
      } else {
        conditions.push(ilike(trackedOrdersTable.label, `%${search}%`));
      }
    }

    const whereClause = and(...conditions);

    const [totalResult, orders] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(trackedOrdersTable).where(whereClause),
      db
        .select()
        .from(trackedOrdersTable)
        .where(whereClause)
        .orderBy(desc(trackedOrdersTable.createdAt))
        .limit(per_page)
        .offset(offset),
    ]);

    res.json({
      orders: orders.map((o) => ({
        ...o,
        statusLabel: statusLabel(o.status),
        charge: o.charge ? String(o.charge) : null,
      })),
      total: Number(totalResult[0].count),
      page,
      perPage: per_page,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list orders");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/orders", requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  try {
    const parsed = AddOrderBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid body" });
      return;
    }

    const { orderIds, label } = parsed.data;
    const apiConfig = await getApiConfig(userId);
    const apiData = await fetchOrdersByIds(orderIds, apiConfig);

    const inserted = [];
    for (const oid of orderIds) {
      const apiOrder = apiData[String(oid)];
      const status = apiOrder ? Number(apiOrder.status) : -1;

      const [row] = await db
        .insert(trackedOrdersTable)
        .values({
          userId,
          orderId: oid,
          label: label ?? null,
          status,
          charge: apiOrder?.charge ?? null,
          remains: apiOrder?.remains ?? null,
          startCount: apiOrder?.start_count ?? null,
          link: apiOrder?.link ?? null,
          quantity: apiOrder?.quantity ?? null,
          lastCheckedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning();

      if (row) {
        await db.insert(statusEventsTable).values({
          userId,
          orderId: oid,
          oldStatus: null,
          newStatus: status,
          source: "manual",
        });
        inserted.push({
          ...row,
          statusLabel: statusLabel(row.status),
          charge: row.charge ? String(row.charge) : null,
        });
      }
    }

    res.status(201).json(inserted);
  } catch (err) {
    req.log.error({ err }, "Failed to add orders");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/orders/sync", requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  try {
    const result = await syncOrdersForUser(userId);
    res.json({ ...result, syncedAt: new Date() });
  } catch (err) {
    req.log.error({ err }, "Failed to sync orders");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/orders/:orderId", requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  try {
    const parsed = GetOrderParams.safeParse({ orderId: Number(req.params.orderId) });
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid order ID" });
      return;
    }

    const { orderId } = parsed.data;
    const rows = await db
      .select()
      .from(trackedOrdersTable)
      .where(and(eq(trackedOrdersTable.orderId, orderId), eq(trackedOrdersTable.userId, userId)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const order = rows[0];
    const events = await db
      .select()
      .from(statusEventsTable)
      .where(and(eq(statusEventsTable.orderId, orderId), eq(statusEventsTable.userId, userId)))
      .orderBy(desc(statusEventsTable.createdAt))
      .limit(50);

    res.json({
      order: {
        ...order,
        statusLabel: statusLabel(order.status),
        charge: order.charge ? String(order.charge) : null,
      },
      events,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get order");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/orders/:orderId", requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  try {
    const parsed = RemoveOrderParams.safeParse({ orderId: Number(req.params.orderId) });
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid order ID" });
      return;
    }

    await db
      .delete(trackedOrdersTable)
      .where(and(eq(trackedOrdersTable.orderId, parsed.data.orderId), eq(trackedOrdersTable.userId, userId)));

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to remove order");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/orders/:orderId/refresh", requireAuth, async (req, res) => {
  const userId = (req as any).userId;
  try {
    const parsed = RefreshOrderParams.safeParse({ orderId: Number(req.params.orderId) });
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid order ID" });
      return;
    }

    const { orderId } = parsed.data;
    const rows = await db
      .select()
      .from(trackedOrdersTable)
      .where(and(eq(trackedOrdersTable.orderId, orderId), eq(trackedOrdersTable.userId, userId)))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const order = rows[0];
    const apiConfig = await getApiConfig(userId);
    const apiData = await fetchOrdersByIds([orderId], apiConfig);
    const apiOrder = apiData[String(orderId)];

    if (!apiOrder) {
      res.status(502).json({ error: "Could not fetch from SMM API" });
      return;
    }

    const newStatus = Number(apiOrder.status);
    const oldStatus = order.status;

    const [updated] = await db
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
      .where(eq(trackedOrdersTable.id, order.id))
      .returning();

    if (newStatus !== oldStatus) {
      await db.insert(statusEventsTable).values({
        userId,
        orderId,
        oldStatus,
        newStatus,
        source: "manual",
      });
      await sendTelegramNotification(orderId, oldStatus, newStatus, userId);
    }

    res.json({
      ...updated,
      statusLabel: statusLabel(updated.status),
      charge: updated.charge ? String(updated.charge) : null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to refresh order");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as ordersRouter };
