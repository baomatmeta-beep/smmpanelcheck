import { pgTable, serial, integer, bigint, text, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const trackedOrdersTable = pgTable("tracked_orders", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().default("default"),
  orderId: bigint("order_id", { mode: "number" }).notNull(),
  label: text("label"),
  status: integer("status").notNull().default(-1),
  charge: numeric("charge", { precision: 12, scale: 4 }),
  remains: integer("remains"),
  startCount: integer("start_count"),
  link: text("link"),
  quantity: integer("quantity"),
  lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTrackedOrderSchema = createInsertSchema(trackedOrdersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTrackedOrder = z.infer<typeof insertTrackedOrderSchema>;
export type TrackedOrder = typeof trackedOrdersTable.$inferSelect;
