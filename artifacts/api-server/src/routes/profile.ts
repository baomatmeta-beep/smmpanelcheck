import { Router } from "express";
import { db } from "@workspace/db";
import { profilesTable } from "@workspace/db";
import { UpdateProfileBody } from "@workspace/api-zod";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { logger } from "../lib/logger";

const router = Router();

const DEFAULT_USER = "default";

async function ensureProfile() {
  const existing = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, DEFAULT_USER))
    .limit(1);

  if (existing.length > 0) return existing[0];

  const webhookToken = randomBytes(32).toString("hex");
  const [created] = await db
    .insert(profilesTable)
    .values({ userId: DEFAULT_USER, webhookToken })
    .returning();
  return created;
}

router.get("/profile", async (req, res) => {
  try {
    const profile = await ensureProfile();
    res.json({
      id: profile.id,
      userId: profile.userId,
      smmApiToken: profile.smmApiToken,
      webhookToken: profile.webhookToken,
      createdAt: profile.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/profile", async (req, res) => {
  try {
    const parsed = UpdateProfileBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid body" });
      return;
    }

    const profile = await ensureProfile();
    const [updated] = await db
      .update(profilesTable)
      .set({ smmApiToken: parsed.data.smmApiToken, updatedAt: new Date() })
      .where(eq(profilesTable.id, profile.id))
      .returning();

    res.json({
      id: updated.id,
      userId: updated.userId,
      smmApiToken: updated.smmApiToken,
      webhookToken: updated.webhookToken,
      createdAt: updated.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to update profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/profile/regenerate-token", async (req, res) => {
  try {
    const profile = await ensureProfile();
    const newToken = randomBytes(32).toString("hex");
    const [updated] = await db
      .update(profilesTable)
      .set({ webhookToken: newToken, updatedAt: new Date() })
      .where(eq(profilesTable.id, profile.id))
      .returning();

    req.log.info({ userId: updated.userId }, "Cron token regenerated");
    res.json({
      id: updated.id,
      userId: updated.userId,
      smmApiToken: updated.smmApiToken,
      webhookToken: updated.webhookToken,
      createdAt: updated.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to regenerate token");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as profileRouter, ensureProfile };
