import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const storeSettings = mysqlTable("store_settings", {
  id: int("id").primaryKey().default(1),
  adminPasswordHash: varchar("adminPasswordHash", { length: 255 }).notNull(),
  authVersion: int("authVersion").default(1).notNull(),
  primaryColor: varchar("primaryColor", { length: 32 }).default("#1388ff").notNull(),
  secondaryColor: varchar("secondaryColor", { length: 32 }).default("#00c2ff").notNull(),
  contactUrl: varchar("contactUrl", { length: 512 }).default("https://discord.com/channels/1577860874310254612/1578130922190938112").notNull(),
  storeLogo: varchar("storeLogo", { length: 1000 }).default("https://images.unsplash.com/photo-1618005198919-d3d4b5a92ead?auto=format&fit=crop&w=300&q=88").notNull(),
  couponCode: varchar("couponCode", { length: 64 }),
  couponDiscount: int("couponDiscount"),
  couponExpiresAt: timestamp("couponExpiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type StoreSettings = typeof storeSettings.$inferSelect;

export const storeProducts = mysqlTable("store_products", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  category: varchar("category", { length: 64 }).notNull(),
  categoryLabel: varchar("categoryLabel", { length: 64 }).notNull(),
  price: int("price").notNull(),
  oldPrice: int("oldPrice"),
  rating: int("rating").default(5).notNull(),
  reviews: int("reviews").default(0).notNull(),
  badge: varchar("badge", { length: 100 }),
  description: text("description").notNull(),
  image: varchar("image", { length: 1000 }).notNull(),
  accent: varchar("accent", { length: 32 }).default("#1388ff").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type StoreProduct = typeof storeProducts.$inferSelect;
export type InsertStoreProduct = typeof storeProducts.$inferInsert;
