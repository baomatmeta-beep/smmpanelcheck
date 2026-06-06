import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const statusEventsTable = pgTable("status_events", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().default("default"),
  orderId: integer("order_id").notNull(),
  oldStatus: integer("old_status"),
  newStatus: integer("new_status").notNull(),
  source: text("source").notNull().default("manual"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertStatusEventSchema = createInsertSchema(statusEventsTable).omit({ id: true, createdAt: true });
export type InsertStatusEvent = z.infer<typeof insertStatusEventSchema>;
export type StatusEvent = typeof statusEventsTable.$inferSelect;
