// Real HTTP sessions against a disposable, migrated database only.
import "dotenv/config";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
assert(new URL(process.env.DATABASE_URL).pathname.endsWith("_test"));
const host = "http://127.0.0.1:4000",
  origin = process.env.ORIGIN;
function client(name) {
  let cookie = "";
  const credentials = {
    email: randomUUID() + "@example.org",
    name,
    password: randomUUID(),
  };
  async function call(path, b, status = 200, method = b ? "POST" : "GET") {
    const res = await fetch(host + "/api" + path, {
      method,
      headers: {
        origin,
        cookie,
        "x-cs": "1",
        "content-type": "application/json",
      },
      body: JSON.stringify(b),
    });
    const v = await res.json();
    assert.equal(res.status, status, path + JSON.stringify(v));
    if (res.headers.get("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    return v;
  }
  return Object.assign(call, {
    signup: () => call("/register", credentials),
    credentials,
    cookie: () => cookie,
    expire: (id) =>
      (cookie =
        "cs=" +
        jwt.sign({ sub: id, epoch: 0 }, process.env.JWT_SECRET, {
          expiresIn: -2,
        })),
  });
}
const a = client("Alia"),
  b = client("Ben"),
  c = client("Kai"),
  v = client("Sam");
await a("/me", undefined, 401);
const owner = await a.signup();
await a("/register", a.credentials, 409);
a.expire(owner.id);
await a("/me", undefined, 401);
await a("/login", { ...a.credentials, password: randomUUID() }, 401);
await a("/login", a.credentials);
const w = await a("/spaces", { name: "Studio North" }),
  path = "/spaces/" + w.id;
assert.equal((await a("/me")).spaces[0].role, "OWNER");
await Promise.all([b.signup(), c.signup(), v.signup()]);
await c(path, undefined, 403);
await c("/join", { token: "invalid" }, 400);
for (const [user, role] of [
  [b, "MEMBER"],
  [v, "VIEWER"],
]) {
  const { token } = await a(path + "/invites", { role });
  await user("/join", { token });
  await user("/join", { token }, 409);
  await user(path + "/invites", { role }, 403);
}
const ch = (await b(path)).resources[0];
assert.equal(ch.name, "general");
console.log(
  "PASS identity, expiration, roles, invitations and tenant isolation",
);
import { io } from "socket.io-client";
import { once } from "node:events";
const socket = (user, url = host) =>
  io(url, {
    transports: ["websocket"],
    extraHeaders: { Cookie: user.cookie(), Origin: origin },
    reconnection: false,
  });
const x = socket(a),
  y = socket(b, process.env.SECOND),
  z = socket(c),
  watch = socket(v);
const join = (s) =>
  s.timeout(4000).emitWithAck("join", { sid: w.id, rid: ch.id });
assert((await join(x)).ok);
assert((await join(y)).ok);
assert((await join(z)).error);
await join(watch);
const send = (s, data) =>
  s.timeout(3500).emitWithAck("send", { rid: ch.id, ...data });
const item = { nonce: randomUUID(), body: "First" };
assert((await send(watch, item)).error);
const live = once(y, "message");
assert((await send(x, item)).ok);
assert.equal((await live)[0].body, "First");
assert((await send(x, item)).ok);
const history = "/resources/" + ch.id + "/messages";
assert.equal((await b(history)).length, 1);
await send(x, { nonce: randomUUID(), body: "Second" });
const ms = await b(history);
assert.equal((await b(history + "?before=" + ms[1].id))[0].body, "First");
await b(history + "/" + ms[0].id, { remove: true }, 403);
console.log(
  "PASS socket rooms, viewer rejection, live delivery, persistence, pagination, deduplication",
  process.env.SECOND || host,
);
for (const s of [x, y, z, watch]) s.close();
import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from "@hocuspocus/provider";
import WebSocket from "ws";
const sleep = (n) => new Promise((resolve) => setTimeout(resolve, n));
async function sync(user, kind, id, deny = false) {
  const ws = new HocuspocusProviderWebsocket({
    url: host.replace("http", "ws") + "/sync",
    WebSocketPolyfill: class extends WebSocket {
      constructor(url) {
        super(url, { origin, headers: { Cookie: user.cookie() } });
      }
    },
  });
  const conn = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Sync timeout")), 6000);
    const p = new HocuspocusProvider({
      websocketProvider: ws,
      name: kind + ":" + id,
      token: "session",
      onSynced: () => {
        clearTimeout(timer);
        deny ? reject(Error("Unexpected access")) : resolve(p);
      },
      onAuthenticationFailed: () => {
        clearTimeout(timer);
        deny ? resolve(p) : reject(Error("Auth failed"));
      },
    });
    p.attach();
  });
  return {
    ws,
    doc: conn.document,
    close() {
      conn.destroy();
      ws.destroy();
      conn.document.destroy();
    },
  };
}
for (const kind of ["Document", "Board", "Code"]) {
  const { id } = await b(path + "/resources", { kind, name: kind });
  await c("/resources/" + id + "/visit", {}, 403);
  const [one, two, reader, denied] = await Promise.all([
    sync(a, kind, id),
    sync(b, kind, id),
    sync(v, kind, id),
    sync(c, kind, id, true),
  ]);
  denied.close();
  one.doc.getText("test").insert(0, "A");
  two.doc.getText("test").insert(0, "B");
  reader.doc.getText("test").insert(0, "X");
  await sleep(1200);
  let saved = one.doc.getText("test").toString();
  assert.equal(saved.length, 2);
  assert.equal(saved, two.doc.getText("test").toString());
  assert(!saved.includes("X"));
  one.ws.disconnect();
  await sleep(200);
  one.doc.getText("test").insert(0, "C");
  two.doc.getText("test").insert(0, "D");
  await one.ws.connect();
  await sleep(1600);
  saved = one.doc.getText("test").toString();
  assert.equal(saved.length, 4);
  assert.equal(saved, two.doc.getText("test").toString());
  for (const client of [one, two, reader]) client.close();
  await sleep(400);
  const again = await sync(a, kind, id);
  assert.equal(again.doc.getText("test").toString(), saved);
  again.close();
  console.log(
    "PASS",
    kind,
    "convergence, offline merge, viewer write rejection, nonmember denial and reopen",
  );
}
const code = (await b(path)).resources.find((r) => r.kind === "Code");
const run = "/resources/" + code.id + "/run";
await v(run, {}, 403);
await c(run, undefined, 403);
if (!(await a(run)).enabled) await a(run, {}, 503);
console.log("PASS sandbox permissions and configuration guard");
const sender = socket(a);
assert((await join(sender)).ok);
for (const resource of (await a(path)).resources.filter(
  (r) => r.kind !== "Chat",
)) {
  const card = {
    nonce: randomUUID(),
    body: resource.kind === "Code" ? "\x60\x60\x60python\nprint(1)" : "Open",
    shared: resource.id,
  };
  assert((await send(sender, card)).ok);
  assert.equal((await b(history)).at(-1).shared, resource.id);
}
sender.close();
assert.equal((await b(path + "/alerts")).length, 3);
assert((await b(path + "/search?q=print")).length);
await b(path + "/alerts", {});
assert((await b(path + "/alerts")).every((x) => x.read));
console.log("PASS resource cards, alerts and search");
if (process.env.LOAD) {
  const start = performance.now();
  const results = await Promise.all(
    Array.from({ length: 10 }, async () => {
      const times = [];
      for (let i = 0; i < 10; i++) {
        const t = performance.now();
        await b(history);
        times.push(performance.now() - t);
      }
      return times;
    }),
  );
  console.log(
    "100 history requests, 10 clients, elapsed ms",
    Math.round(performance.now() - start),
    "p95 ms",
    Math.round(results.flat().sort((a, b) => a - b)[94]),
  );
}
