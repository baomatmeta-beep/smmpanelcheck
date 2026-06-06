import { Router } from "express";
import { db } from "@workspace/db";
import { statusEventsTable } from "@workspace/db";
import { ListEventsQueryParams } from "@workspace/api-zod";
import { eq, and, desc, sql } from "drizzle-orm";

const router = Router();
const DEFAULT_USER = "default";

router.get("/events", async (req, res) => {
  try {
    const parsed = ListEventsQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid query params" });
      return;
    }

    const { orderId, page = 1, per_page = 30 } = parsed.data;
    const offset = (page - 1) * per_page;

    const conditions = [eq(statusEventsTable.userId, DEFAULT_USER)];
    if (orderId !== null && orderId !== undefined) {
      conditions.push(eq(statusEventsTable.orderId, orderId));
    }

    const whereClause = and(...conditions);

    const [totalResult, events] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(statusEventsTable)
        .where(whereClause),
      db
        .select()
        .from(statusEventsTable)
        .where(whereClause)
        .orderBy(desc(statusEventsTable.createdAt))
        .limit(per_page)
        .offset(offset),
    ]);

    res.json({
      events,
      total: Number(totalResult[0].count),
      page,
      perPage: per_page,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to list events");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as eventsRouter };
