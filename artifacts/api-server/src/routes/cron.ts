import { Router } from "express";
import { db } from "@workspace/db";
import { profilesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { syncOrdersForUser } from "../lib/sync";
import { logger } from "../lib/logger";

const router = Router();

async function validateToken(token: string): Promise<string | null> {
  if (!token) return null;
  const rows = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.webhookToken, token))
    .limit(1);
  return rows.length > 0 ? rows[0].userId : null;
}

router.get("/cron/sync", async (req, res) => {
  const token = (req.query.token as string) || "";

  if (!token) {
    res.status(401).json({ error: "Missing token" });
    return;
  }

  const userId = await validateToken(token);
  if (!userId) {
    res.status(403).json({ error: "Invalid token" });
    return;
  }

  logger.info({ userId }, "Cron sync triggered via GET");

  try {
    const result = await syncOrdersForUser(userId);
    res.json({
      success: true,
      userId,
      ...result,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Cron sync failed");
    res.status(500).json({ error: "Sync failed" });
  }
});

router.post("/cron/sync", async (req, res) => {
  const token =
    (req.query.token as string) ||
    (req.body?.token as string) ||
    (req.headers["x-cron-token"] as string) ||
    "";

  if (!token) {
    res.status(401).json({ error: "Missing token" });
    return;
  }

  const userId = await validateToken(token);
  if (!userId) {
    res.status(403).json({ error: "Invalid token" });
    return;
  }

  logger.info({ userId }, "Cron sync triggered via POST");

  try {
    const result = await syncOrdersForUser(userId);
    res.json({
      success: true,
      userId,
      ...result,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Cron sync failed");
    res.status(500).json({ error: "Sync failed" });
  }
});

router.get("/cron/status", async (req, res) => {
  const token = (req.query.token as string) || "";

  if (!token) {
    res.status(401).json({ error: "Missing token" });
    return;
  }

  const userId = await validateToken(token);
  if (!userId) {
    res.status(403).json({ error: "Invalid token" });
    return;
  }

  const rows = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1);

  res.json({
    status: "ok",
    userId,
    timestamp: new Date().toISOString(),
    hasSmmToken: !!rows[0]?.smmApiToken,
  });
});

export { router as cronRouter };
