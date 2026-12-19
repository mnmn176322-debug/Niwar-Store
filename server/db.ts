import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertStoreProduct, InsertUser, storeProducts, storeSettings, users } from "../drizzle/schema";
import { ENV } from './_core/env';

// The managed database closes a connection after about 340 seconds without
// traffic, and TCP keep-alive does not prevent it. Keep this pool when changing
// the file: it closes idle connections first, so a request after a quiet period
// does not pick up a connection the server already dropped.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  // Retry a read once on another connection when its connection was lost.
  // Writes are not retried: a lost connection cannot tell whether they applied.
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

function hashInitialPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function getStoreSettings() {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");

  let result = await db.select().from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
  if (result.length === 0) {
    const initialPassword = process.env.NOIR_ADMIN_INITIAL_PASSWORD;
    if (!initialPassword) throw new Error("NOIR_ADMIN_INITIAL_PASSWORD is not configured");
    await db.insert(storeSettings).values({
      id: 1,
      adminPasswordHash: hashInitialPassword(initialPassword),
      authVersion: 1,
      primaryColor: "#1388ff",
      secondaryColor: "#00c2ff",
      contactUrl: "https://discord.com/channels/1577860874310254612/1578130922190938112",
    }).onDuplicateKeyUpdate({ set: { id: 1 } });
    result = await db.select().from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
  }
  return result[0];
}

export async function updateStoreSettings(patch: Partial<typeof storeSettings.$inferInsert>) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(storeSettings).set({ ...patch, updatedAt: new Date() }).where(eq(storeSettings.id, 1));
  return getStoreSettings();
}

export async function listStoreProducts() {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  return db.select().from(storeProducts).orderBy(desc(storeProducts.createdAt));
}

export async function getStoreData() {
  const [settings, products] = await Promise.all([getStoreSettings(), listStoreProducts()]);
  return { settings, products };
}

export async function createStoreProduct(product: InsertStoreProduct) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const result = await db.insert(storeProducts).values(product);
  const rawResult = result as unknown as { insertId?: number } | Array<{ insertId?: number }>;
  const rawInsertId = Array.isArray(rawResult) ? rawResult[0]?.insertId : rawResult.insertId;
  const insertId = Number(rawInsertId);
  if (!Number.isInteger(insertId) || insertId < 1) throw new Error("Product insert did not return a valid id");
  const created = await db.select().from(storeProducts).where(eq(storeProducts.id, insertId)).limit(1);
  return created[0];
}

export async function updateStoreProduct(id: number, product: InsertStoreProduct) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const existing = await db.select().from(storeProducts).where(eq(storeProducts.id, id)).limit(1);
  if (!existing[0]) return undefined;
  await db.update(storeProducts).set({ ...product, updatedAt: new Date() }).where(eq(storeProducts.id, id));
  const updated = await db.select().from(storeProducts).where(eq(storeProducts.id, id)).limit(1);
  return updated[0];
}

export async function deleteStoreProduct(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.delete(storeProducts).where(eq(storeProducts.id, id));
}
