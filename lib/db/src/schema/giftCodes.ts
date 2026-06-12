import { pgTable, serial, integer, text, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const giftCodesTable = pgTable("gift_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  amount: numeric("amount", { precision: 10, scale: 4 }).notNull(),
  maxUses: integer("max_uses").notNull().default(1),
  usesCount: integer("uses_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const giftCodeRedemptionsTable = pgTable("gift_code_redemptions", {
  id: serial("id").primaryKey(),
  codeId: integer("code_id").notNull().references(() => giftCodesTable.id),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type GiftCode = typeof giftCodesTable.$inferSelect;
export type GiftCodeRedemption = typeof giftCodeRedemptionsTable.$inferSelect;
