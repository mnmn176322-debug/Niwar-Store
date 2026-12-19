import { Router } from "express";
import { z } from "zod";
import { clearAdminSession, clearLoginFailures, hashPassword, loginAllowed, recordLoginFailure, requireAdmin, requireAdminHeader, setAdminSession, verifyPassword } from "./adminAuth";
import { createStoreProduct, deleteStoreProduct, getStoreData, getStoreSettings, listStoreProducts, updateStoreProduct, updateStoreSettings } from "./db";
import type { InsertStoreProduct } from "../drizzle/schema";

const router = Router();
const discordTicketUrl = "https://discord.com/channels/1577860874310254612/1578130922190938112";
const colorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Invalid color");
const productSchema = z.object({
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(64),
  categoryLabel: z.string().trim().min(1).max(64),
  price: z.number().int().nonnegative(),
  oldPrice: z.number().int().nonnegative().nullable().optional(),
  badge: z.string().trim().max(100).nullable().optional(),
  description: z.string().trim().min(1).max(5000),
  image: z.string().url().max(1000),
  accent: colorSchema.optional(),
});
const settingsSchema = z.object({
  primaryColor: colorSchema,
  secondaryColor: colorSchema,
  contactUrl: z.string().url().max(512),
  storeLogo: z.string().url().max(1000),
  couponCode: z.string().trim().max(64).nullable().optional(),
  couponDiscount: z.number().int().min(0).max(100).nullable().optional(),
  couponDays: z.number().int().min(1).max(3650).nullable().optional(),
});
const passwordSchema = z.object({ currentPassword: z.string().min(1).max(256), newPassword: z.string().min(8).max(256) });

function publicSettings(settings: Awaited<ReturnType<typeof getStoreSettings>>) {
  if (!settings) return { primaryColor: "#1388ff", secondaryColor: "#00c2ff", contactUrl: discordTicketUrl, storeLogo: "", coupon: null };
  const couponActive = Boolean(settings.couponCode && settings.couponDiscount && settings.couponExpiresAt && settings.couponExpiresAt.getTime() > Date.now());
  return {
    primaryColor: settings.primaryColor,
    secondaryColor: settings.secondaryColor,
    contactUrl: settings.contactUrl,
    storeLogo: settings.storeLogo,
    coupon: couponActive ? { code: settings.couponCode, discount: settings.couponDiscount, expiresAt: settings.couponExpiresAt } : null,
  };
}

export function registerStoreApi(app: Router) {
  app.get("/api/store/data", async (_req, res) => {
    try {
      const data = await getStoreData();
      res.json({ settings: publicSettings(data.settings), products: data.products });
    } catch (error) {
      console.error("[StoreApi] public data failed", error instanceof Error ? error.message : "unknown");
      res.status(503).json({ error: "STORE_UNAVAILABLE" });
    }
  });

  router.post("/login", async (req, res) => {
    if (!loginAllowed(req)) {
      res.status(429).json({ error: "TOO_MANY_ATTEMPTS" });
      return;
    }
    try {
      const settings = await getStoreSettings();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const resetPw = process.env.NOIR_ADMIN_RESET_PASSWORD;
      if (settings && resetPw && password === resetPw) {
        const updated = await updateStoreSettings({ adminPasswordHash: hashPassword(resetPw), authVersion: settings.authVersion + 1 });
        clearLoginFailures(req);
        setAdminSession(res, req, updated.authVersion);
        res.json({ ok: true });
        return;
      }
      if (!settings || !verifyPassword(password, settings.adminPasswordHash)) {
        recordLoginFailure(req);
        res.status(401).json({ error: "INVALID_CREDENTIALS" });
        return;
      }
      clearLoginFailures(req);
      setAdminSession(res, req, settings.authVersion);
      res.json({ ok: true });
    } catch (error) {
      console.error("[AdminApi] login failed", error instanceof Error ? error.message : "unknown");
      res.status(503).json({ error: "ADMIN_UNAVAILABLE" });
    }
  });

  router.post("/logout", requireAdmin, requireAdminHeader, (req, res) => {
    clearAdminSession(res, req);
    res.json({ ok: true });
  });

  router.get("/session", requireAdmin, (_req, res) => res.json({ authenticated: true }));

  router.get("/data", requireAdmin, async (_req, res) => {
    const data = await getStoreData();
    res.json({ settings: { ...publicSettings(data.settings), couponDays: data.settings?.couponExpiresAt ? Math.max(1, Math.ceil((data.settings.couponExpiresAt.getTime() - Date.now()) / 86400000)) : 30 }, products: data.products });
  });

  router.post("/products", requireAdmin, requireAdminHeader, async (req, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "INVALID_PRODUCT", details: parsed.error.flatten() }); return; }
    const product = await createStoreProduct(parsed.data as InsertStoreProduct);
    res.status(201).json(product);
  });

  router.put("/products/:id", requireAdmin, requireAdminHeader, async (req, res) => {
    const id = Number(req.params.id);
    const parsed = productSchema.safeParse(req.body);
    if (!Number.isInteger(id) || id < 1 || !parsed.success) { res.status(400).json({ error: "INVALID_PRODUCT" }); return; }
    const product = await updateStoreProduct(id, parsed.data);
    if (!product) { res.status(404).json({ error: "PRODUCT_NOT_FOUND" }); return; }
    res.json(product);
  });

  router.delete("/products/:id", requireAdmin, requireAdminHeader, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ error: "INVALID_PRODUCT" }); return; }
    await deleteStoreProduct(id);
    res.status(204).end();
  });

  router.put("/settings", requireAdmin, requireAdminHeader, async (req, res) => {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "INVALID_SETTINGS", details: parsed.error.flatten() }); return; }
    const input = parsed.data;
    const expiresAt = input.couponCode && input.couponDiscount && input.couponDays ? new Date(Date.now() + input.couponDays * 86400000) : null;
    const settings = await updateStoreSettings({ primaryColor: input.primaryColor, secondaryColor: input.secondaryColor, contactUrl: input.contactUrl, storeLogo: input.storeLogo, couponCode: input.couponCode || null, couponDiscount: input.couponDiscount || null, couponExpiresAt: expiresAt });
    res.json({ settings: publicSettings(settings) });
  });

  router.put("/password", requireAdmin, requireAdminHeader, async (req, res) => {
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "PASSWORD_TOO_WEAK", message: "كلمة المرور الجديدة يجب أن تكون 8 أحرف أو أكثر" }); return; }
    const settings = await getStoreSettings();
    if (!settings || !verifyPassword(parsed.data.currentPassword, settings.adminPasswordHash)) { res.status(401).json({ error: "INVALID_CURRENT_PASSWORD" }); return; }
    const next = await updateStoreSettings({ adminPasswordHash: hashPassword(parsed.data.newPassword), authVersion: settings.authVersion + 1 });
    clearAdminSession(res, req);
    res.json({ ok: true, message: "تم تغيير كلمة المرور. سجّل الدخول من جديد.", authVersion: next.authVersion });
  });

  app.use("/api/admin", router);
}
