import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import * as storage from "./storage";

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const BCRYPT_ROUNDS = 10;

// ---------- Rate limiting (in-memory, per-key sliding window) ----------

type RateEntry = number[]; // timestamps of recent hits
const rateMap = new Map<string, RateEntry>();

export function checkRate(key: string, limit = 100, windowMs = 60 * 60 * 1000): boolean {
  const cutoff = Date.now() - windowMs;
  let entry = rateMap.get(key);
  if (!entry) {
    entry = [];
    rateMap.set(key, entry);
  }
  while (entry.length && entry[0] < cutoff) entry.shift();
  if (entry.length >= limit) return false;
  entry.push(Date.now());
  return true;
}

export function clientIp(req: Request): string {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

// ---------- Auth middleware ----------

export interface AuthedRequest extends Request {
  adminId?: string;
  adminEmail?: string;
  sessionToken?: string;
}

export function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && /^Bearer\s+/i.test(header)) {
    return header.replace(/^Bearer\s+/i, "").trim() || null;
  }
  const queryToken = req.query.token;
  if (typeof queryToken === "string" && queryToken) return queryToken;
  return null;
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ message: "Unauthorized" });
  const session = storage.getSession(token);
  if (!session) return res.status(401).json({ message: "Unauthorized" });
  req.adminId = session.admin_id;
  req.adminEmail = session.email;
  req.sessionToken = token;
  next();
}

// ---------- Login / password ----------

export async function login(email: string, password: string) {
  const admin = storage.getAdminByEmail(email);
  if (!admin) return null;
  const ok = await bcrypt.compare(password, admin.password_hash);
  if (!ok) return null;
  const token = randomBytes(32).toString("hex");
  storage.createSession(token, admin.id, admin.email, new Date(Date.now() + SESSION_TTL_MS));
  return { token, email: admin.email };
}

export async function changePassword(
  adminId: string,
  currentPassword: string,
  newPassword: string,
): Promise<boolean> {
  if (!newPassword || newPassword.length < 8) return false;
  const admin = storage.getAdminById(adminId);
  if (!admin) return false;
  const ok = await bcrypt.compare(currentPassword, admin.password_hash);
  if (!ok) return false;
  storage.setAdminPassword(adminId, await bcrypt.hash(newPassword, BCRYPT_ROUNDS));
  return true;
}

// ---------- Recovery key ----------

const RECOVERY_CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const SETTING_RECOVERY_HASH = "recovery_key_hash";
const SETTING_RECOVERY_FP = "recovery_key_env_fingerprint";
const SETTING_ADMIN_PW_FP = "admin_pw_env_fingerprint";

export function generateRecoveryKeyPlaintext(): string {
  const groups: string[] = [];
  for (let g = 0; g < 4; g++) {
    let group = "";
    for (let i = 0; i < 4; i++) {
      const idx = randomBytes(1)[0] % RECOVERY_CHARSET.length;
      group += RECOVERY_CHARSET[idx];
    }
    groups.push(group);
  }
  return groups.join("-");
}

export function normalizeRecoveryKey(input: string): string {
  return (input || "").toUpperCase().replace(/[^A-Z2-9]/g, "");
}

export async function setRecoveryKey(plaintext: string): Promise<void> {
  const hash = await bcrypt.hash(normalizeRecoveryKey(plaintext), BCRYPT_ROUNDS);
  storage.setSetting(SETTING_RECOVERY_HASH, hash);
}

export function recoveryKeyExists(): boolean {
  return !!storage.getSetting(SETTING_RECOVERY_HASH);
}

export async function verifyRecoveryKey(input: string): Promise<boolean> {
  const normalized = normalizeRecoveryKey(input);
  if (normalized.length < 12) return false;
  const hash = storage.getSetting(SETTING_RECOVERY_HASH);
  if (!hash) return false;
  return bcrypt.compare(normalized, hash);
}

export async function resetPasswordWithRecoveryKey(
  email: string,
  recoveryKey: string,
  newPassword: string,
): Promise<boolean> {
  if (!newPassword || newPassword.length < 8) return false;
  const admin = storage.getAdminByEmail(email);
  if (!admin) return false;
  const ok = await verifyRecoveryKey(recoveryKey);
  if (!ok) return false;
  storage.setAdminPassword(admin.id, await bcrypt.hash(newPassword, BCRYPT_ROUNDS));
  // One-time use: clear the stored hash and invalidate every session.
  storage.setSetting(SETTING_RECOVERY_HASH, null);
  storage.deleteAllSessionsForAdmin(admin.id);
  return true;
}

// ---------- Bootstrap (fingerprint-gated env-var application) ----------

function fingerprint(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function bootstrapAdmin(): Promise<void> {
  const email = process.env.ADMIN_EMAIL || "nick@tdlx.org";
  const envPassword = process.env.ADMIN_PASSWORD;

  const existing = storage.getAdminByEmail(email);

  if (!envPassword) {
    if (!existing) {
      const generated = randomBytes(12).toString("base64url");
      storage.upsertAdmin(email, await bcrypt.hash(generated, BCRYPT_ROUNDS));
      // Printed exactly once — change it after signing in.
      console.log(
        `\n[bootstrap] Admin account created for ${email}\n[bootstrap] Generated admin password (change it after signing in): ${generated}\n`,
      );
    }
    return;
  }

  const fp = fingerprint(envPassword);
  const storedFp = storage.getSetting(SETTING_ADMIN_PW_FP);
  if (storedFp === fp && existing) {
    // Same env value already applied once — never silently reset an in-app change.
    return;
  }
  storage.upsertAdmin(email, await bcrypt.hash(envPassword, BCRYPT_ROUNDS));
  storage.setSetting(SETTING_ADMIN_PW_FP, fp);
  console.log(`[bootstrap] Applied ADMIN_PASSWORD from environment for ${email}`);
}

export async function bootstrapRecoveryKey(): Promise<void> {
  const envKey = process.env.RECOVERY_KEY;
  if (!envKey) return;
  const fp = fingerprint(envKey);
  const storedFp = storage.getSetting(SETTING_RECOVERY_FP);
  if (storedFp === fp) return;
  await setRecoveryKey(envKey);
  storage.setSetting(SETTING_RECOVERY_FP, fp);
  console.log("[bootstrap] Applied RECOVERY_KEY from environment");
}
