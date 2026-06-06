import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const profilesTable = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique().default("default"),
  smmApiToken: text("smm_api_token"),
  webhookToken: text("webhook_token").notNull().unique(),
  // API configuration
  apiType: text("api_type").notNull().default("traditional"), // "traditional" | "v2"
  apiBaseUrl: text("api_base_url").notNull().default("https://Hotrotuongtac.vn/api"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertProfileSchema = createInsertSchema(profilesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Profile = typeof profilesTable.$inferSelect;
