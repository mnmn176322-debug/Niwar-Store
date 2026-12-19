import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { parse } from "cookie";
import { getStoreSettings } from "./db";

export const ADMIN_SESSION_COOKIE = "noir_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; resetAt: number }>();

type SessionPayload = { v: 1; exp: number; authVersion: number };

function secret() {
  const value = process.env.NOIR_ADMIN_SESSION_SECRET;
  if (!value) throw new Error("NOIR_ADMIN_SESSION_SECRET is not configured");
  return value;
}

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function timingSafeStringEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${base64url(salt)}$${base64url(derived)}`;
}

export function verifyPassword(password: string, encoded: string) {
  const [algorithm, saltValue, hashValue] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltValue || !hashValue) return false;
  try {
    const salt = Buffer.from(saltValue, "base64url");
    const expected = Buffer.from(hashValue, "base64url");
    const actual = crypto.scryptSync(password, salt, expected.length, { N: 16384, r: 8, p: 1 });
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function signPayload(payload: SessionPayload) {
  const encoded = base64url(JSON.stringify(payload));
  const signature = crypto.createHmac("sha256", secret()).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

function readPayload(token: string): SessionPayload | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = crypto.createHmac("sha256", secret()).update(encoded).digest("base64url");
  if (!timingSafeStringEqual(signature, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (parsed.v !== 1 || !Number.isInteger(parsed.authVersion) || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isSecureRequest(req: Request) {
  return req.get("x-forwarded-proto") === "https" || req.secure;
}

export function setAdminSession(res: Response, req: Request, authVersion: number) {
  const now = Math.floor(Date.now() / 1000);
  const token = signPayload({ v: 1, exp: now + SESSION_TTL_SECONDS, authVersion });
  res.cookie(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isSecureRequest(req),
    sameSite: isSecureRequest(req) ? "none" : "lax",
    path: "/",
    // Express expects cookie maxAge in milliseconds; the signed payload remains in seconds.
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
}

export function clearAdminSession(res: Response, req: Request) {
  res.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    secure: isSecureRequest(req),
    sameSite: isSecureRequest(req) ? "none" : "lax",
    path: "/",
  });
}

function clientKey(req: Request) {
  return req.get("x-forwarded-for")?.split(",")[0]?.trim() || req.ip || "unknown";
}

export function loginAllowed(req: Request) {
  const now = Date.now();
  const key = clientKey(req);
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) return true;
  return entry.count < MAX_LOGIN_ATTEMPTS;
}

export function recordLoginFailure(req: Request) {
  const now = Date.now();
  const key = clientKey(req);
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) attempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  else entry.count += 1;
}

export function clearLoginFailures(req: Request) {
  attempts.delete(clientKey(req));
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const token = parse(req.headers.cookie || "")[ADMIN_SESSION_COOKIE];
    const payload = token ? readPayload(token) : null;
    const settings = payload ? await getStoreSettings() : null;
    if (!payload || !settings || payload.authVersion !== settings.authVersion) {
      res.status(401).json({ error: "UNAUTHORIZED" });
      return;
    }
    res.locals.admin = true;
    next();
  } catch (error) {
    console.error("[AdminAuth] session validation failed", error instanceof Error ? error.message : "unknown");
    res.status(401).json({ error: "UNAUTHORIZED" });
  }
}

export function requireAdminHeader(req: Request, res: Response, next: NextFunction) {
  if (req.get("x-noir-admin") !== "1") {
    res.status(403).json({ error: "CSRF_BLOCKED" });
    return;
  }
  next();
}
