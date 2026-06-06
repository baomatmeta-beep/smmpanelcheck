import { Router } from "express";
import { db } from "@workspace/db";
import { telegramSettingsTable } from "@workspace/db";
import { UpdateTelegramSettingsBody } from "@workspace/api-zod";
import { eq } from "drizzle-orm";

const router = Router();
const DEFAULT_USER = "default";

router.get("/telegram", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(telegramSettingsTable)
      .where(eq(telegramSettingsTable.userId, DEFAULT_USER))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: "No telegram settings found" });
      return;
    }

    const s = rows[0];
    res.json({
      id: s.id,
      chatId: s.chatId,
      hasToken: !!s.botToken,
      enabled: s.enabled,
      createdAt: s.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get telegram settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/telegram", async (req, res) => {
  try {
    const parsed = UpdateTelegramSettingsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid body" });
      return;
    }

    const { botToken, chatId, enabled } = parsed.data;

    const existing = await db
      .select()
      .from(telegramSettingsTable)
      .where(eq(telegramSettingsTable.userId, DEFAULT_USER))
      .limit(1);

    let result;
    if (existing.length > 0) {
      const [updated] = await db
        .update(telegramSettingsTable)
        .set({
          botToken,
          chatId,
          enabled: enabled ?? true,
          updatedAt: new Date(),
        })
        .where(eq(telegramSettingsTable.id, existing[0].id))
        .returning();
      result = updated;
    } else {
      const [created] = await db
        .insert(telegramSettingsTable)
        .values({ userId: DEFAULT_USER, botToken, chatId, enabled: enabled ?? true })
        .returning();
      result = created;
    }

    res.json({
      id: result.id,
      chatId: result.chatId,
      hasToken: !!result.botToken,
      enabled: result.enabled,
      createdAt: result.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to update telegram settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/telegram", async (req, res) => {
  try {
    await db
      .delete(telegramSettingsTable)
      .where(eq(telegramSettingsTable.userId, DEFAULT_USER));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete telegram settings");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as telegramRouter };
