import { cookies, headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { ObjectId } from "mongodb";
import { ABSOLUTE_MS, createSession, destroySession, lookupSession, validToken } from "./session";
import type { SessionUser } from "./types";

/* Todo lo que depende de cookies/cabeceras de Next vive aquí. Cada página y cada acción del panel
   llama a requireUser() — la seguridad no depende solo del proxy. */
const PROD = process.env.NODE_ENV === "production";
export const COOKIE = PROD ? "__Host-ar_session" : "ar_session";

export async function clientIp() {
  const h = await headers();
  return h.get("x-nf-client-connection-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "unknown";
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token && validToken(token) ? lookupSession(token) : null;
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  return user;
}

export async function requireOwner(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "owner") redirect("/admin?denied=1");
  return user;
}

export async function startSession(userId: ObjectId) {
  const h = await headers();
  const token = await createSession(userId, await clientIp(), h.get("user-agent"));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: PROD,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(ABSOLUTE_MS / 1000),
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await destroySession(token);
  jar.delete(COOKIE);
}

/* Solo rutas internas del panel (evita redirecciones abiertas). */
export const safeNext = (v: unknown) => (typeof v === "string" && /^\/admin(?:\/[\w\-./?=&%]*)?$/.test(v) && !v.includes("//") ? v : "/admin");
