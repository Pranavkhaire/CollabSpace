// One authoritative Yjs host per document namespace. PostgreSQL holds binary state.
import { Hocuspocus } from "@hocuspocus/server";
import { WebSocketServer } from "ws";
import * as Y from "yjs";
import type { Server } from "node:http";
import type { Router } from "express";
import { db, origin, access, identify, str, check, log } from "./core.js";
import { io } from "./chat.js";
export async function info(uid: string, id: string, level = "read") {
  const r = await db.resource.findUnique({
    where: { id },
    select: { kind: true, name: true, sid: true },
  });
  check(r && r.kind !== "Chat", 404);
  const role = await access(uid, r.sid, level);
  return { ...r, role };
}
const last = new Map<string, number>();
export const hub = new Hocuspocus({
  debounce: 600,
  maxDebounce: 3000,
  async onAuthenticate({ requestHeaders, documentName, connectionConfig }) {
    const u = await identify(requestHeaders.cookie);
    const [kind, id] = documentName.split(":");
    const r = await info(u.id, id);
    check(documentName === r.kind + ":" + id, 403);
    connectionConfig.readOnly = r.role === "VIEWER";
    return { uid: u.id, id, sid: r.sid, name: u.name, title: r.name };
  },
  async beforeHandleMessage({ context, requestHeaders, connection }) {
    const u = await identify(requestHeaders.cookie);
    const r = await info(u.id, context.id);
    check(u.id === context.uid, 403);
    connection.readOnly = r.role === "VIEWER";
  },
  async onLoadDocument({ documentName, document }) {
    const row = await db.resource.findUniqueOrThrow({
      where: { id: documentName.split(":")[1] },
    });
    if (row.state) Y.applyUpdate(document, row.state);
  },
  async onStoreDocument({ document, documentName, context }) {
    const id = documentName.split(":")[1];
    const result = await db.resource.updateMany({
      where: { id },
      data: {
        state: Buffer.from(Y.encodeStateAsUpdate(document)),
        updated: new Date(),
      },
    });
    if (
      result.count &&
      context?.uid &&
      Date.now() - (last.get(id) || 0) > 60000
    ) {
      last.set(id, Date.now());
      await log(context.sid, context.name + " edited " + context.title);
      io.to(context.sid).emit("refresh");
    }
  },
});
export function collaboration(server: Server, api: Router) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8388608 });
  if (process.env.SYNC_DISABLED !== "true")
    server.on("upgrade", (req, sock, head) => {
      if (req.url?.split("?")[0] !== "/sync") return;
      if (req.headers.origin !== origin) return sock.destroy();
      wss.handleUpgrade(req, sock, head, (ws) => hub.handleConnection(ws, req));
    });
  api.get("/resources/:id/versions", async (req, res) => {
    const rid = str(req.params.id);
    await info(res.locals.u.id, rid);
    res.json(
      await db.version.findMany({
        where: { rid },
        orderBy: { created: "desc" },
        take: 20,
      }),
    );
  });
  api.post("/resources/:id/versions", async (req, res) => {
    const rid = str(req.params.id),
      uid = res.locals.u.id;
    check((await info(uid, rid, "write")).kind === "Document");
    const text = str(req.body.text, 200000);
    check(text.startsWith('{"type":"doc"'));
    await db.version.create({ data: { uid, rid, text } });
    res.json({});
  });
}
setInterval(() => {
  for (const d of hub.documents.values())
    for (const c of d.getConnections()) {
      identify(c.request.headers.cookie)
        .then((u) => info(u.id, c.context.id))
        .catch(() => c.close());
    }
}, 30000).unref();
