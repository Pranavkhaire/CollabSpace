// Shared access checks for HTTP and both WebSocket protocols.
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto";
export const db = new PrismaClient(),
  env = process.env,
  origin = env.ORIGIN!,
  secret = env.JWT_SECRET!;
if (!origin || !secret || secret.length < 32)
  throw Error("Set ORIGIN and a long random JWT_SECRET");
export function check(
  ok: unknown,
  status = 400,
  message = "Invalid input",
): asserts ok {
  if (!ok) throw Object.assign(Error(message), { status });
}
export function str(v: unknown, len = 80, min = 1) {
  check(typeof v === "string" && v.trim().length >= min && v.length <= len);
  return v.trim();
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function identify(cookie = "") {
  let data;
  try {
    data = jwt.verify(cookie.match(/(?:^|; *)cs=([^;]+)/)?.[1] || "", secret, {
      algorithms: ["HS256"],
    }) as jwt.JwtPayload;
  } catch {}
  check(data?.sub, 401, "Sign in again");
  const u = await db.user.findUnique({ where: { id: data.sub } });
  check(u && u.epoch === data.epoch, 401, "Session expired");
  return u;
}
export async function access(uid: string, sid: string, level = "read") {
  const m = await db.member.findUnique({ where: { uid_sid: { uid, sid } } });
  check(
    m &&
      (level === "read" ||
        m.role === "OWNER" ||
        (level === "manage" && m.role === "ADMIN") ||
        (level === "write" && m.role !== "VIEWER")),
    403,
    "Access denied",
  );
  return m.role;
}
export async function resource(uid: string, id: string, level = "read") {
  const r = await db.resource.findUnique({ where: { id } });
  check(r, 404, "Resource removed");
  await access(uid, r.sid, level);
  return r;
}
export async function log(sid: string, text: string) {
  await db.space.update({
    where: { id: sid },
    data: { updated: new Date(), events: { create: { text } } },
  });
}
const buckets = new Map<string, number>();
setInterval(() => buckets.clear(), 60000).unref();
export function limit(key: string, max: number) {
  const count = (buckets.get(key) || 0) + 1;
  buckets.set(key, count);
  check(count <= max, 429, "Too many requests. Retry in a minute.");
}
