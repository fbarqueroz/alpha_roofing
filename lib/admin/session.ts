import { createHash, randomBytes } from "node:crypto";
import type { ObjectId } from "mongodb";
import { cols } from "../db";
import { dummyHash, verifyPassword } from "./password";
import type { SessionUser, UserDoc } from "./types";

/* Sesiones guardadas en MongoDB: la cookie solo trae un token aleatorio; en la base se guarda su hash.
   Así se pueden cerrar sesiones desde el servidor (usuario desactivado, clave cambiada). */
export const IDLE_MS = 24 * 60 * 60 * 1000; // se cierra tras 24 h sin usarse
export const ABSOLUTE_MS = 14 * 24 * 60 * 60 * 1000; // y nunca dura más de 14 días
const TOUCH_MS = 10 * 60 * 1000;

const MAX_FAILS_PER_EMAIL = 5;
const MAX_FAILS_PER_IP = 20;
const WINDOW_MS = 15 * 60 * 1000;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const validToken = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t);

export type AuthResult = { ok: true; user: UserDoc } | { ok: false; reason: "invalid" | "throttled" };

export async function authenticate(emailRaw: string, password: string, ip: string): Promise<AuthResult> {
  const { users, attempts } = await cols();
  const email = emailRaw.trim().toLowerCase().slice(0, 160);
  const emailKey = `email:${email}`;
  const ipKey = `ip:${ip}`;
  const since = new Date(Date.now() - WINDOW_MS);

  const [byEmail, byIp] = await Promise.all([
    attempts.countDocuments({ key: emailKey, at: { $gte: since } }),
    attempts.countDocuments({ key: ipKey, at: { $gte: since } }),
  ]);
  if (byEmail >= MAX_FAILS_PER_EMAIL || byIp >= MAX_FAILS_PER_IP) return { ok: false, reason: "throttled" };

  const user = await users.findOne({ email });
  // Siempre se verifica una clave (aunque el correo no exista) para que el tiempo de respuesta sea el mismo.
  const valid = await verifyPassword(password, user ? user.passwordHash : await dummyHash());
  if (!user || !valid || !user.active) {
    const at = new Date();
    await attempts.insertMany([{ key: emailKey, at }, { key: ipKey, at }]);
    return { ok: false, reason: "invalid" };
  }
  await attempts.deleteMany({ key: emailKey });
  await users.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  return { ok: true, user };
}

export async function createSession(userId: ObjectId, ip: string, ua: string | null) {
  const { sessions } = await cols();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await sessions.insertOne({
    _id: sha(token),
    userId,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + IDLE_MS),
    ip: ip.slice(0, 64),
    ua: ua ? ua.slice(0, 200) : null,
  });
  return token;
}

export async function lookupSession(token: string): Promise<SessionUser | null> {
  if (!validToken(token)) return null;
  const { sessions, users } = await cols();
  const s = await sessions.findOne({ _id: sha(token) });
  if (!s) return null;
  const now = Date.now();
  if (s.expiresAt.getTime() <= now || s.createdAt.getTime() + ABSOLUTE_MS <= now) {
    await sessions.deleteOne({ _id: s._id });
    return null;
  }
  const user = await users.findOne({ _id: s.userId });
  if (!user || !user.active) return null;
  if (now - s.lastSeenAt.getTime() > TOUCH_MS) {
    const expiresAt = new Date(Math.min(now + IDLE_MS, s.createdAt.getTime() + ABSOLUTE_MS));
    await sessions.updateOne({ _id: s._id }, { $set: { lastSeenAt: new Date(now), expiresAt } });
  }
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

export async function destroySession(token: string) {
  if (!validToken(token)) return;
  const { sessions } = await cols();
  await sessions.deleteOne({ _id: sha(token) });
}

export async function destroyUserSessions(userId: ObjectId) {
  const { sessions } = await cols();
  await sessions.deleteMany({ userId });
}
