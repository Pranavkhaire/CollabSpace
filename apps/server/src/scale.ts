// WebSocket-only transport avoids per-request poll affinity across replicas.
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";
import { io } from "./chat.js";
import { env, db } from "./core.js";
import { hub } from "./sync.js";
import type { Server } from "node:http";
export async function cluster(server: Server) {
  const pub = env.REDIS_URL ? createClient({ url: env.REDIS_URL }) : null;
  const sub = pub?.duplicate();
  if (pub && sub) {
    for (const client of [pub, sub])
      client.on("error", () => console.warn("Redis connection interrupted"));
    await Promise.all([pub.connect(), sub.connect()]);
    io.adapter(createAdapter(pub, sub));
  }
  let closing = false;
  async function stop() {
    if (closing) return;
    closing = true;
    const timeout = setTimeout(() => process.exit(1), 12000);
    server.close();
    hub.closeConnections();
    await io.close();
    for (let i = 0; i < 80 && hub.documents.size; i++)
      await new Promise((r) => setTimeout(r, 100));
    await Promise.all([pub?.close(), sub?.close(), db.$disconnect()]);
    clearTimeout(timeout);
    process.exit();
  }
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
// Adapter control events also evict passive subscribers on the dedicated sync node.
function evict({
  uid,
  sid,
  rid,
}: {
  uid?: string;
  sid?: string;
  rid?: string;
}) {
  for (const d of hub.documents.values())
    for (const c of d.getConnections()) {
      const ctx = c.context;
      if (
        (!uid || ctx.uid === uid) &&
        (!sid || ctx.sid === sid) &&
        (!rid || ctx.id === rid)
      )
        c.close();
    }
}
io.on("evict", evict);
export function revoke(filter: { uid?: string; sid?: string; rid?: string }) {
  evict(filter);
  if (env.REDIS_URL) io.serverSideEmit("evict", filter);
}
