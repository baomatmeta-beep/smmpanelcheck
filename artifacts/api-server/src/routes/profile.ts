import { Router } from "express";
import { db } from "@workspace/db";
import { profilesTable } from "@workspace/db";
import { UpdateProfileBody } from "@workspace/api-zod";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { logger } from "../lib/logger";

const router = Router();
const DEFAULT_USER = "default";

function formatProfile(p: typeof profilesTable.$inferSelect) {
  return {
    id: p.id,
    userId: p.userId,
    smmApiToken: p.smmApiToken,
    webhookToken: p.webhookToken,
    apiType: p.apiType,
    apiBaseUrl: p.apiBaseUrl,
    createdAt: p.createdAt,
  };
}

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
    res.json(formatProfile(profile));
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
    const updateData: Partial<typeof profilesTable.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (parsed.data.smmApiToken !== undefined) {
      updateData.smmApiToken = parsed.data.smmApiToken;
    }
    if (parsed.data.apiType !== undefined) {
      updateData.apiType = parsed.data.apiType;
    }
    if (parsed.data.apiBaseUrl !== undefined) {
      updateData.apiBaseUrl = parsed.data.apiBaseUrl;
    }

    const [updated] = await db
      .update(profilesTable)
      .set(updateData)
      .where(eq(profilesTable.id, profile.id))
      .returning();

    res.json(formatProfile(updated));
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
    res.json(formatProfile(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to regenerate token");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as profileRouter, ensureProfile };
