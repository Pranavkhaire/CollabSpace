// Socket.IO carries presence and committed changes. HTTP supplies canonical history.
import { Server } from "socket.io";
import type { Router } from "express";
import {
  access,
  check,
  db,
  identify,
  limit,
  log,
  origin,
  resource,
  str,
} from "./core.js";
export const io = new Server({
  transports: ["websocket"],
  maxHttpBufferSize: 150000,
  allowRequest: (req, done) => done(null, req.headers.origin === origin),
});
io.use(async (s, next) => {
  try {
    s.data.uid = (await identify(s.request.headers.cookie)).id;
    next();
  } catch {
    next(Error("Sign in again"));
  }
});
io.on("connection", (s) => {
  const auth = () => identify(s.request.headers.cookie);
  s.join("user:" + s.data.uid);
  const expiry = setInterval(
    () => auth().catch(() => s.disconnect(true)),
    30000,
  );
  s.once("disconnect", () => clearInterval(expiry));
  s.on("join", async (input, ack) => {
    if (typeof ack !== "function") return;
    try {
      const { id } = await auth(),
        sid = str(input.sid),
        rid = input.rid ? str(input.rid) : "";
      limit("join" + id, 150);
      await access(id, sid);
      if (rid) check((await resource(id, rid)).sid === sid, 403);
      for (const room of [s.data.sid, s.data.rid]) if (room) s.leave(room);
      Object.assign(s.data, { sid, rid });
      await s.join(rid ? [sid, rid] : [sid]);
      ack({ ok: true });
    } catch {
      ack({ error: "Access denied" });
    }
  });
  s.on("typing", async () => {
    try {
      const u = await auth();
      limit("typing" + u.id, 100);
      const r = await resource(u.id, s.data.rid, "write");
      s.to(r.id).emit("typing", u.name);
    } catch {}
  });
  for (const event of ["send", "share"])
    s.on(event, async (input, ack) => {
      if (typeof ack !== "function") return;
      try {
        const u = await auth(),
          uid = u.id,
          r = await resource(uid, str(input.rid), "write"),
          rid = r.id;
        check(
          (s.rooms.has(rid) ||
            (event === "share" &&
              input.shared &&
              s.data.rid === input.shared)) &&
            r.kind === "Chat",
          403,
        );
        limit("send" + uid, 60);
        const body = str(input.body, 32000),
          nonce = str(input.nonce),
          shared = input.shared ? str(input.shared) : null,
          reply = input.reply ? Number(input.reply) : null;
        const card = shared ? await resource(uid, shared) : null;
        check(!card || card.sid === r.sid, 403);
        const parent = reply
          ? await db.message.findFirst({ where: { id: reply, rid } })
          : null;
        check(!reply || parent);
        const msg = await db.message
          .create({
            data: { body, nonce, uid, rid, shared, reply },
            include: { user: { select: { name: true } }, reactions: true },
          })
          .catch(async (e) => {
            if (e.code !== "P2002") throw e;
            return null;
          });
        if (msg) {
          io.to(rid).emit("message", msg);
          const members = await db.member.findMany({
            where: { sid: r.sid },
            include: { user: { select: { name: true } } },
          });
          const targets = members.filter(
            (m) =>
              m.uid !== uid &&
              (shared ||
                m.uid === parent?.uid ||
                body.includes("@" + m.user.name)),
          );
          const text =
            u.name +
            (card
              ? " shared " + card.name
              : parent
                ? " replied"
                : " mentioned you") +
            " in #" +
            r.name;
          if (targets.length)
            await db.alert.createMany({
              data: targets.map((m) => ({ sid: r.sid, rid, uid: m.uid, text })),
            });
          if (card) await log(r.sid, text);
          await db.resource.update({
            where: { id: rid },
            data: { updated: new Date() },
          });
          io.to(r.sid).emit("refresh");
        }
        ack({ ok: true });
      } catch (e: any) {
        ack({ error: e.status ? e.message : "Message failed" });
      }
    });
});
export function messaging(
  api: Router,
  revoke: (filter: { rid: string }) => void,
) {
  api.post("/resources/:id/visit", async (req, res) => {
    const uid = res.locals.u.id,
      rid = str(req.params.id);
    await resource(uid, rid);
    await db.visit.upsert({
      where: { uid_rid: { uid, rid } },
      create: { uid, rid },
      update: { seen: new Date() },
    });
    res.json({});
  });
  api.post("/spaces/:sid/resources", async (req, res) => {
    const sid = str(req.params.sid),
      u = res.locals.u,
      { kind } = req.body;
    check(["Chat", "Document", "Board", "Code"].includes(kind));
    await access(u.id, sid, kind === "Chat" ? "manage" : "write");
    const name = str(req.body.name);
    const r = await db.resource.create({
      data: { name, kind, sid, creator: u.id },
    });
    await log(sid, u.name + " created " + name);
    io.to(sid).emit("refresh");
    res.json({ id: r.id });
  });
  api.patch("/resources/:id", async (req, res) => {
    const u = res.locals.u,
      r = await resource(u.id, str(req.params.id), "write");
    if (r.kind === "Chat" || r.creator !== u.id)
      await access(u.id, r.sid, "manage");
    await db.resource.update({
      where: { id: r.id },
      data: { name: str(req.body.name) },
    });
    io.to(r.sid).emit("refresh");
    res.json({});
  });
  api.delete("/resources/:id", async (req, res) => {
    const u = res.locals.u,
      r = await resource(u.id, str(req.params.id), "write");
    if (r.kind === "Chat" || r.creator !== u.id)
      await access(u.id, r.sid, "manage");
    await db.resource.delete({ where: { id: r.id } });
    revoke({ rid: r.id });
    await log(r.sid, u.name + " deleted " + r.name);
    io.to(r.sid).emit("refresh");
    res.json({});
  });
  api.get("/resources/:id/messages", async (req, res) => {
    const r = await resource(res.locals.u.id, str(req.params.id));
    const before = Number(req.query.before) || undefined;
    res.json(
      (
        await db.message.findMany({
          where: { rid: r.id, id: { lt: before } },
          take: 40,
          orderBy: { id: "desc" },
          include: { user: { select: { name: true } }, reactions: true },
        })
      ).reverse(),
    );
  });
  api.post("/resources/:id/messages/:mid", async (req, res) => {
    const uid = res.locals.u.id,
      r = await resource(uid, str(req.params.id), "write"),
      mid = Number(req.params.mid);
    const msg = await db.message.findFirst({ where: { id: mid, rid: r.id } });
    check(msg, 404);
    const emoji = req.body.emoji;
    if (emoji) {
      check(["👍", "❤️", "🎉"].includes(emoji));
      const key = { mid, uid, emoji },
        where = { mid_uid_emoji: key };
      if (await db.reaction.findUnique({ where }))
        await db.reaction.delete({ where });
      else await db.reaction.create({ data: key });
    } else {
      check(msg.uid === uid, 403);
      if (req.body.remove) await db.message.delete({ where: { id: mid } });
      else
        await db.message.update({
          where: { id: mid },
          data: { body: str(req.body.body, 32000), edited: new Date() },
        });
    }
    io.to(r.id).emit("history", mid);
    res.json({});
  });
}
