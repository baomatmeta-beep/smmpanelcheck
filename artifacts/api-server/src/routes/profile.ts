import { Router } from "express";
import { db } from "@workspace/db";
import { profilesTable } from "@workspace/db";
import { UpdateProfileBody } from "@workspace/api-zod";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import { logger } from "../lib/logger";
import { requireAuth } from "../middlewares/requireAuth";
import { fetchOrdersByIds, buildApiConfig } from "../lib/smm";

const router = Router();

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

async function ensureProfile(userId: string) {
  const existing = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId))
    .limit(1);

  if (existing.length > 0) return existing[0];

  const webhookToken = randomBytes(32).toString("hex");
  const [created] = await db
    .insert(profilesTable)
    .values({ userId, webhookToken })
    .returning();
  return created;
}

router.get("/profile", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const profile = await ensureProfile(userId);
    res.json(formatProfile(profile));
  } catch (err) {
    req.log.error({ err }, "Failed to get profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/profile", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const parsed = UpdateProfileBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid body" });
      return;
    }

    const profile = await ensureProfile(userId);
    const updateData: Partial<typeof profilesTable.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (parsed.data.smmApiToken !== undefined) updateData.smmApiToken = parsed.data.smmApiToken;
    if (parsed.data.apiType !== undefined) updateData.apiType = parsed.data.apiType;
    if (parsed.data.apiBaseUrl !== undefined) updateData.apiBaseUrl = parsed.data.apiBaseUrl;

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

router.post("/profile/regenerate-token", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const profile = await ensureProfile(userId);
    const newToken = randomBytes(32).toString("hex");
    const [updated] = await db
      .update(profilesTable)
      .set({ webhookToken: newToken, updatedAt: new Date() })
      .where(eq(profilesTable.id, profile.id))
      .returning();

    req.log.info({ userId }, "Cron token regenerated");
    res.json(formatProfile(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to regenerate token");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Test API connection with current config
router.post("/profile/test-connection", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).userId;
    const profile = await ensureProfile(userId);

    if (!profile.smmApiToken) {
      res.status(400).json({ ok: false, error: "Chưa cài đặt API Token" });
      return;
    }

    const apiConfig = buildApiConfig(profile);
    const startMs = Date.now();

    // Try to fetch a dummy order to test connectivity
    // For traditional: call /facebook/get_orders with a fake order ID and check for a valid JSON response
    // For V2: call the endpoint with action=status
    let testPassed = false;
    let errorMsg = "";
    let responseMs = 0;

    try {
      if (apiConfig.apiType === "traditional") {
        const params = new URLSearchParams();
        params.append("token", apiConfig.token);
        params.append("order_ids[]", "1"); // test with dummy ID
        const resp = await fetch(`${apiConfig.baseUrl}/facebook/get_orders`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString(),
          signal: AbortSignal.timeout(10000),
        });
        responseMs = Date.now() - startMs;
        if (resp.ok) {
          const body = await resp.json();
          // If we get any JSON response (even empty {}), the connection works
          testPassed = typeof body === "object";
          if (!testPassed) errorMsg = "Phản hồi không hợp lệ từ API";
        } else {
          errorMsg = `HTTP ${resp.status}: ${resp.statusText}`;
        }
      } else {
        // V2
        const params = new URLSearchParams();
        params.append("key", apiConfig.token);
        params.append("action", "status");
        params.append("orders", "1");
        const resp = await fetch(apiConfig.baseUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: params.toString(),
          signal: AbortSignal.timeout(10000),
        });
        responseMs = Date.now() - startMs;
        if (resp.ok) {
          const body = await resp.json();
          testPassed = typeof body === "object";
          if (!testPassed) errorMsg = "Phản hồi không hợp lệ từ API";
        } else {
          errorMsg = `HTTP ${resp.status}: ${resp.statusText}`;
        }
      }
    } catch (e: any) {
      responseMs = Date.now() - startMs;
      if (e?.name === "TimeoutError") {
        errorMsg = "Timeout sau 10 giây — kiểm tra lại URL";
      } else {
        errorMsg = e?.message ?? "Không kết nối được";
      }
    }

    res.json({
      ok: testPassed,
      apiType: apiConfig.apiType,
      baseUrl: apiConfig.baseUrl,
      responseMs,
      error: testPassed ? null : errorMsg,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to test connection");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { router as profileRouter, ensureProfile };
