import { cluster, revoke } from "./scale.js";
import { runs } from "./run.js";
import { collaboration } from "./sync.js";
import { io, messaging } from "./chat.js";
// Express entry point, session cookies and workspace lifecycle.
import express from "express";
import { createServer } from "node:http";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import {
  db,
  env,
  origin,
  secret,
  check,
  str,
  digest,
  identify,
  access,
  log,
  limit,
} from "./core.js";
const app = express(),
  server = createServer(app);
const api = express.Router();
app.disable("x-powered-by");
app.use("/api", api);
api.use(
  (req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.headers.origin === origin)
      res.set({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Headers": "content-type,x-cs",
        "Access-Control-Allow-Methods": "GET,POST,DELETE,PATCH",
      });
    if (req.method === "OPTIONS") return void res.sendStatus(204);
    if (req.method !== "GET")
      check(
        req.headers.origin === origin && req.headers["x-cs"] === "1",
        403,
        "Untrusted request",
      );
    next();
  },
  express.json({ limit: "256kb" }),
);
api.get("/health", async (_, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ ok: true });
});
const cookie = {
  httpOnly: true,
  secure: origin.startsWith("https:"),
  sameSite: "lax" as const,
  path: "/",
};
function session(res: express.Response, u: { id: string; epoch: number }) {
  res.cookie(
    "cs",
    jwt.sign({ sub: u.id, epoch: u.epoch }, secret, { expiresIn: "7d" }),
    { ...cookie, maxAge: 604800000 },
  );
}
function password(p: unknown) {
  check(
    typeof p === "string" && p.length >= 8 && Buffer.byteLength(p) <= 72,
    400,
    "Use 8–72 bytes for your password",
  );
  return p;
}
api.post(["/register", "/login"], async (req, res) => {
  limit("auth" + req.ip, 30);
  const b = req.body,
    email = str(b.email, 254).toLowerCase(),
    p = password(b.password);
  check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 400, "Invalid email");
  const signup = req.path === "/register";
  const u = signup
    ? await db.user.create({
        data: {
          name: str(b.name, 48),
          email,
          password: await bcrypt.hash(p, 12),
        },
      })
    : await db.user.findUnique({ where: { email } });
  check(
    u && (signup || (await bcrypt.compare(p, u.password))),
    401,
    "Incorrect email or password",
  );
  session(res, u);
  res.json({ id: u.id });
});
api.use(async (req, res, next) => {
  res.locals.u = await identify(req.headers.cookie);
  next();
});
api.post("/logout", async (_, res) => {
  await db.user.update({
    where: { id: res.locals.u.id },
    data: { epoch: { increment: 1 } },
  });
  revoke({ uid: res.locals.u.id });
  io.in("user:" + res.locals.u.id).disconnectSockets(true);
  res.clearCookie("cs", cookie).json({});
});
api.get("/me", async (_, res) => {
  const { id, name, email, theme } = res.locals.u;
  const memberships = await db.member.findMany({
    where: { uid: id },
    include: { space: { include: { _count: { select: { members: true } } } } },
    orderBy: { space: { updated: "desc" } },
  });
  res.json({
    id,
    name,
    email,
    theme,
    spaces: memberships.map(({ role, space }) => ({ ...space, role })),
  });
});
api.patch("/me", async (req, res) => {
  const u = res.locals.u,
    b = req.body;
  check(["dark", "light"].includes(b.theme));
  if (b.password) {
    limit("pw" + u.id, 6);
    check(
      await bcrypt.compare(password(b.current), u.password),
      400,
      "Incorrect current password",
    );
  }
  const next = await db.user.update({
    where: { id: u.id },
    data: {
      name: str(b.name, 48),
      theme: b.theme,
      ...(b.password && {
        password: await bcrypt.hash(password(b.password), 12),
        epoch: { increment: 1 },
      }),
    },
  });
  if (b.password) {
    revoke({ uid: u.id });
    io.in("user:" + u.id).disconnectSockets(true);
  }
  session(res, next);
  res.json({});
});
api.post("/spaces", async (req, res) => {
  const uid = res.locals.u.id;
  res.json(
    await db.space.create({
      data: {
        name: str(req.body.name),
        members: { create: { uid, role: "OWNER" } },
        resources: { create: { creator: uid, name: "general", kind: "Chat" } },
      },
    }),
  );
});
api.post("/join", async (req, res) => {
  const { id: uid, name } = res.locals.u;
  const sid = await db.$transaction(
    async (tx) => {
      const i = await tx.invite.findUnique({
        where: { hash: digest(str(req.body.token)) },
      });
      check(i && i.expires > new Date(), 400, "Invalid or expired invitation");
      await tx.member.create({ data: { uid, sid: i.sid, role: i.role } });
      return i.sid;
    },
    { isolationLevel: "Serializable" },
  );
  await log(sid, name + " joined");
  io.to(sid).emit("refresh");
  res.json({ id: sid });
});
const spaces = express.Router({ mergeParams: true });
api.use(
  "/spaces/:sid",
  async (req, res, next) => {
    const sid = (res.locals.sid = str(req.params.sid));
    res.locals.role = await access(res.locals.u.id, sid);
    next();
  },
  spaces,
);
spaces.get("/", async (_, res) => {
  const { sid: id, role } = res.locals;
  res.json(
    await db.space.findUnique({
      where: { id },
      include: {
        members: { include: { user: { select: { id: true, name: true } } } },
        invites: ["OWNER", "ADMIN"].includes(role)
          ? {
              where: { expires: { gt: new Date() } },
              select: { id: true, expires: true, role: true },
            }
          : false,
        events: { orderBy: { id: "desc" }, take: 60 },
        resources: {
          select: {
            id: true,
            name: true,
            kind: true,
            creator: true,
            updated: true,
            visits: { where: { uid: res.locals.u.id } },
          },
          orderBy: { created: "asc" },
        },
      },
    }),
  );
});
spaces.patch("/", async (req, res) => {
  const { sid: id, u } = res.locals;
  await access(u.id, id, "manage");
  res.json(
    await db.space.update({
      where: { id },
      data: {
        name: str(req.body.name),
        description: str(req.body.description, 500, 0),
      },
    }),
  );
});
spaces.delete("/", async (_, res) => {
  const { sid: id, u } = res.locals;
  await access(u.id, id, "owner");
  await db.space.delete({ where: { id } });
  revoke({ sid: id });
  io.in(id).disconnectSockets(true);
  res.json({});
});
spaces.post("/invites", async (req, res) => {
  const { sid, u } = res.locals;
  await access(u.id, sid, "manage");
  const token = randomBytes(32).toString("hex"),
    role = req.body.role;
  check(["MEMBER", "VIEWER"].includes(role));
  await db.invite.create({
    data: {
      sid,
      role,
      hash: digest(token),
      expires: new Date(Date.now() + 604800000),
    },
  });
  res.json({ token });
});
spaces.delete("/invites/:id", async (req, res) => {
  const { sid, u } = res.locals;
  await access(u.id, sid, "manage");
  await db.invite.deleteMany({ where: { id: req.params.id, sid } });
  res.json({});
});
spaces.post("/members/:uid", async (req, res) => {
  const { sid, role, u } = res.locals,
    uid = req.params.uid,
    next = req.body.role;
  const where = { uid_sid: { uid, sid } };
  const target = await access(uid, sid);
  check(
    target !== "OWNER" &&
      (role === "OWNER" ||
        (role === "ADMIN" && target !== "ADMIN" && next !== "ADMIN") ||
        (uid === u.id && next === "REMOVE")),
    403,
  );
  if (next === "REMOVE") await db.member.delete({ where });
  else {
    check(["MEMBER", "ADMIN", "VIEWER"].includes(next));
    await db.member.update({ where, data: { role: next } });
  }
  revoke({ uid, sid });
  io.in("user:" + uid).disconnectSockets(true);
  await log(sid, u.name + " updated membership");
  io.to(sid).emit("refresh");
  res.json({});
});
io.attach(server, { destroyUpgrade: false });
messaging(api, revoke);
collaboration(server, api);
runs(api);
// ROUTES
spaces.get("/presence", async (_, res) => {
  const peers = await io.in(res.locals.sid).fetchSockets();
  res.json(peers.map((p) => ({ uid: p.data.uid, rid: p.data.rid })));
});
spaces.get("/search", async (req, res) => {
  const q = str(req.query.q);
  res.json(
    await db.message.findMany({
      where: {
        resource: { sid: res.locals.sid },
        body: { contains: q, mode: "insensitive" },
      },
      select: { rid: true, id: true, body: true },
      orderBy: { id: "desc" },
      take: 25,
    }),
  );
});
spaces.get("/alerts", async (_, res) => {
  res.json(
    await db.alert.findMany({
      where: { sid: res.locals.sid, uid: res.locals.u.id },
      orderBy: { id: "desc" },
      take: 40,
    }),
  );
});
spaces.post("/alerts", async (_, res) => {
  await db.alert.updateMany({
    where: { sid: res.locals.sid, uid: res.locals.u.id },
    data: { read: true },
  });
  res.json({});
});
api.get("/recent", async (_, res) => {
  const uid = res.locals.u.id;
  res.json(
    await db.visit.findMany({
      where: { uid, resource: { space: { members: { some: { uid } } } } },
      orderBy: { seen: "desc" },
      take: 8,
      include: { resource: { select: { name: true, sid: true, kind: true } } },
    }),
  );
});
await cluster(server);
app.use(((err, req, res, next) => {
  const conflict = err.code === "P2002",
    status = conflict ? 409 : err.status || 500;
  if (status >= 500) console.error(err.code || err.name);
  res
    .status(status)
    .json({
      error: conflict
        ? "Already exists"
        : status >= 500
          ? "Service unavailable"
          : err.type
            ? "Invalid request"
            : err.message,
    });
}) as express.ErrorRequestHandler);
if (env.COLLAB_STATIC === "1") app.use(express.static("apps/web/out"));
server.listen(Number(env.PORT || 4000), () =>
  console.log("Listening", env.PORT),
);
