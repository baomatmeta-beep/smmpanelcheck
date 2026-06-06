import { db } from "@workspace/db";
import { telegramSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { statusLabel } from "./smm";
import { logger } from "./logger";

export async function sendTelegramNotification(
  orderId: number,
  oldStatus: number | null,
  newStatus: number,
  userId = "default"
): Promise<void> {
  try {
    const rows = await db
      .select()
      .from(telegramSettingsTable)
      .where(eq(telegramSettingsTable.userId, userId))
      .limit(1);

    if (rows.length === 0 || !rows[0].enabled || !rows[0].botToken) return;

    const { botToken, chatId } = rows[0];

    const from = oldStatus !== null ? statusLabel(oldStatus) : "N/A";
    const to = statusLabel(newStatus);

    const msg = `📦 *Đơn hàng #${orderId}* đã cập nhật trạng thái\n\nTừ: *${from}*\nSang: *${to}*`;

    const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: msg,
        parse_mode: "Markdown",
      }),
    });

    if (!resp.ok) {
      const body = await resp.text();
      logger.warn({ status: resp.status, body }, "Telegram notification failed");
    }
  } catch (err) {
    logger.error({ err }, "Failed to send telegram notification");
  }
}
