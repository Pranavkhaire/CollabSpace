import dynamic from "next/dynamic";
const Shared = dynamic(() => import("./Shared"), {
  ssr: false,
  loading: () => <p>Loading editor…</p>,
});
import Chat from "./Chat";
import { io } from "socket.io-client";
import { host } from "./ui";
// Workspace navigation, authorization-aware actions and member management.
import { useEffect, useState } from "react";
import { api, avatar, date, Form, toast } from "./ui";
export default function Workspace({
  me,
  space,
  rid,
  profile,
  open,
  refresh,
}: any) {
  const [w, set] = useState<any>(),
    [drawer, toggle] = useState(false),
    [link, invite] = useState("");
  useEffect(() => {
    const media = window.matchMedia("(max-width: 850px)");
    const reset = () => toggle(false);
    media.addEventListener("change", reset);
    return () => media.removeEventListener("change", reset);
  }, []);
  const sid = space.id,
    path = "/spaces/" + sid,
    role = space.role,
    admin = ["OWNER", "ADMIN"].includes(role),
    write = role !== "VIEWER";
  const go = (id = "") => {
    location.hash = sid + "/" + id;
    toggle(false);
  };
  const load = () =>
    api(path)
      .then(set)
      .catch((e) => {
        toast(e);
        if (e.message === "Access denied") {
          location.hash = "";
          refresh();
        }
      });
  useEffect(() => {
    load();
  }, [sid]);
  async function change(url: string, b: any, method = "POST", leave = false) {
    try {
      const result = await api(path + url, b, method);
      if (result.token) invite(location.origin + "/#join/" + result.token);
      if (leave) location.hash = "";
      else await load();
      await refresh();
      toast("Saved");
    } catch (e) {
      toast(e);
    }
  }
  const r = w?.resources.find((x: any) => x.id === rid);

  const [socket] = useState(() =>
    io(host || undefined, { autoConnect: false, transports: ["websocket"] }),
  );
  const [online, status] = useState(false);
  useEffect(() => {
    const join = () =>
      socket.emit("join", { sid, rid: r?.id }, (ack: any) => {
        status(!!ack.ok);
        if (ack.ok) load();
        if (ack.error) toast(ack.error);
      });
    const offline = (why: string) => {
      status(false);
      if (why === "io server disconnect") location.reload();
    };
    socket
      .on("connect", join)
      .on("disconnect", offline)
      .on("refresh", load)
      .connect();
    if (r) api("/resources/" + r.id + "/visit", {}).catch(toast);
    return () => {
      socket
        .off("connect", join)
        .off("disconnect", offline)
        .off("refresh", load)
        .disconnect();
      status(false);
    };
  }, [r?.id]);
  async function create(kind: string) {
    const name = prompt(kind + " name");
    if (name) {
      const x = await api(path + "/resources", { name, kind });
      await load();
      go(x.id);
    }
  }
  // HOOKS
  const [presence, peers] = useState<any[]>([]),
    [alerts, notify] = useState<any[]>([]),
    [q, search] = useState(""),
    [hits, results] = useState<any[]>([]),
    [panel, popup] = useState("");
  const [channel, target] = useState(""),
    [snippet, snip] = useState("");
  function update() {
    api(path + "/alerts")
      .then(notify)
      .catch(toast);
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        popup("Search");
      }
      if (e.key === "Escape") popup("");
    };
    const poll = () =>
      api(path + "/presence")
        .then(peers)
        .catch(() => peers([]));
    update();
    poll();
    const interval = setInterval(poll, 6000);
    socket.on("refresh", update);
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(interval);
      socket.off("refresh", update);
      window.removeEventListener("keydown", key);
    };
  }, [online]);
  useEffect(() => {
    let ignore = false;
    results([]);
    const t = setTimeout(() => {
      if (q.trim())
        api(path + "/search?q=" + encodeURIComponent(q.trim()))
          .then((x) => {
            if (!ignore) results(x);
          })
          .catch(toast);
    }, 240);
    return () => {
      ignore = true;
      clearTimeout(t);
    };
  }, [q]);
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase());
  const jump = (id: string) => {
    popup("");
    go(id);
  };
  async function share(text = "") {
    const channels = w.resources.filter((x: any) => x.kind === "Chat");
    if (!channels.length) return toast("Create a channel first");
    target(channels[0].id);
    snip(text);
    popup("Share");
  }
  async function post() {
    const ack = await socket.timeout(6000).emitWithAck("share", {
      rid: channel,
      shared: r.id,
      body: snippet || "Open " + r.name,
      nonce: crypto.randomUUID(),
    });
    if (ack.error) throw Error(ack.error);
    toast("Shared in chat");
    popup("");
  }
  if (!w)
    return (
      <main className="wrap animate-pulse">
        Opening workspace… <button onClick={load}>Retry</button>
      </main>
    );
  return (
    <main className="shell">
      {drawer && (
        <button
          aria-label="Close navigation"
          className="scrim"
          onClick={() => toggle(false)}
        />
      )}
      <div className={"side " + (drawer ? "shown" : "")} id="navigation">
        <div className="rail stack">
          {drawer && (
            <button aria-label="Hide navigation" onClick={() => toggle(false)}>
              <Icon name="Close" />
            </button>
          )}
          <button title="Dashboard" onClick={() => (location.hash = "")}>
            <Icon name="Home" />
          </button>
          {me.spaces.map((s: any) => (
            <button
              key={s.id}
              title={s.name}
              className={s.id === sid ? "primary" : ""}
              onClick={() => (location.hash = s.id)}
            >
              {s.name.slice(0, 2).toUpperCase()}
            </button>
          ))}
          <button
            title="Create workspace"
            onClick={() => open("Create workspace")}
          >
            <Icon name="Plus" />
          </button>
          <div className="grow" />
          {profile}
        </div>
        <aside>
          <h3>{w.name}</h3>
          <small>{role}</small>
          {["Overview", "Members", "Activity", "Settings"].map((x) => (
            <button
              className={(rid || "Overview") === x ? "active" : ""}
              key={x}
              onClick={() => go(x)}
            >
              <Icon name={x} />
              {x}
            </button>
          ))}

          {["Chat", "Document", "Board", "Code"].map((kind) => (
            <details key={kind} open>
              <summary>
                {kind}
                <span>
                  {w.resources.filter((x: any) => x.kind === kind).length}
                </span>
              </summary>
              {w.resources
                .filter((x: any) => x.kind === kind)
                .map((x: any) => (
                  <button
                    className={rid === x.id ? "active" : ""}
                    key={x.id}
                    onClick={() => go(x.id)}
                  >
                    <Icon name={kind} />
                    {x.name}{" "}
                    {kind === "Chat" &&
                    x.id !== rid &&
                    (!x.visits[0] || x.updated > x.visits[0].seen)
                      ? " •"
                      : ""}
                  </button>
                ))}
              {(kind === "Chat" ? admin : write) && (
                <button onClick={() => create(kind).catch(toast)}>
                  ＋ New {kind}
                </button>
              )}
            </details>
          ))}
          {/* NAV */}
        </aside>
      </div>
      <div className="grow stack main">
        <header className="row">
          <button
            aria-label="Toggle navigation"
            aria-controls="navigation"
            className="menu"
            onClick={() => toggle(!drawer)}
          >
            <Icon name="Panel" />
          </button>
          <h3 className="grow truncate">{r?.name || rid || "Overview"}</h3>

          <small className={online ? "connected" : ""}>
            {online ? "● Online" : "Connecting…"}
          </small>
          {r &&
            write &&
            (admin || (r.kind !== "Chat" && r.creator === me.id)) && (
              <>
                <button
                  onClick={() => {
                    const name = prompt("Rename", r.name);
                    if (name)
                      api("/resources/" + r.id, { name }, "PATCH")
                        .then(load)
                        .catch(toast);
                  }}
                >
                  Rename
                </button>
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm("Delete " + r.name + "?"))
                      api("/resources/" + r.id, {}, "DELETE")
                        .then(() => go())
                        .catch(toast);
                  }}
                >
                  Delete
                </button>
              </>
            )}
          {/* HEADER */}
          <button title="Search (Ctrl or ⌘ K)" onClick={() => popup("Search")}>
            <Icon name="Search" /> Search
          </button>
          <button onClick={() => popup("Inbox")}>
            <Icon name="Inbox" /> Inbox{" "}
            {alerts.filter((x) => !x.read).length || ""}
          </button>
          {r && write && r.kind !== "Chat" && (
            <button className="primary" onClick={() => share()}>
              Share
            </button>
          )}
          {panel && (
            <dialog
              className="stack"
              aria-label={panel}
              ref={(d) => {
                if (d && !d.open) d.showModal();
              }}
              onCancel={() => popup("")}
            >
              <div className="row">
                <h3 className="grow">{panel}</h3>
                <button onClick={() => popup("")}>Close</button>
              </div>
              {panel === "Share" ? (
                <>
                  <select
                    aria-label="Channel"
                    value={channel}
                    onChange={(e) => target(e.target.value)}
                  >
                    {w.resources
                      .filter((x: any) => x.kind === "Chat")
                      .map((x: any) => (
                        <option key={x.id} value={x.id}>
                          #{x.name}
                        </option>
                      ))}
                  </select>
                  <button
                    className="primary"
                    onClick={() =>
                      post().catch((e) => {
                        popup("");
                        toast(e);
                      })
                    }
                  >
                    Send to channel
                  </button>
                </>
              ) : panel === "Inbox" ? (
                <>
                  {!alerts.length && <p>No notifications yet.</p>}
                  {!!alerts.length && (
                    <button
                      onClick={() =>
                        api(path + "/alerts", {})
                          .then(update)
                          .catch(toast)
                      }
                    >
                      Mark all read
                    </button>
                  )}
                  {alerts.map((a) => (
                    <button key={a.id} onClick={() => jump(a.rid)}>
                      {!a.read && "● "}
                      {a.text} · {date(a.created)}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <input
                    aria-label="Find"
                    autoFocus
                    placeholder="Search your workspace"
                    value={q}
                    onChange={(e) => search(e.target.value)}
                  />
                  {w.resources
                    .filter((x: any) => match(x.name))
                    .map((x: any) => (
                      <button key={x.id} onClick={() => jump(x.id)}>
                        {x.kind} · {x.name}
                      </button>
                    ))}
                  {w.members
                    .filter((m: any) => match(m.user.name))
                    .map((m: any) => (
                      <button key={m.uid} onClick={() => jump("Members")}>
                        Person · {m.user.name}
                      </button>
                    ))}
                  {hits.map((m) => (
                    <button key={m.id} onClick={() => jump(m.rid)}>
                      Message · {m.body.slice(0, 150)}
                    </button>
                  ))}
                </>
              )}
            </dialog>
          )}
          <button className="btn" onClick={() => go("Members")}>
            Team · {new Set(presence.map((p) => p.uid)).size} online
          </button>
        </header>
        {r ? (
          r.kind === "Chat" ? (
            <Chat key={r.id} {...{ r, w, me, socket, write, go, online }} />
          ) : (
            <Shared key={r.id} {...{ r, me, write, w, socket, share }} />
          )
        ) : (
          <section key={rid} className="content stack">
            {rid === "Members" ? (
              <>
                {admin && (
                  <div className="panel stack">
                    <h3>Invite for 7 days</h3>
                    <div className="row flexible">
                      {["MEMBER", "VIEWER"].map((role) => (
                        <button
                          key={role}
                          className="primary"
                          onClick={() => change("/invites", { role })}
                        >
                          Invite {role.toLowerCase()}
                        </button>
                      ))}
                    </div>
                    {link && (
                      <input
                        aria-label="Invite link"
                        readOnly
                        value={link}
                        onFocus={(e) => e.target.select()}
                      />
                    )}
                    {w.invites.map((i: any) => (
                      <div className="row" key={i.id}>
                        {i.role} until {date(i.expires)}
                        <button
                          onClick={() => {
                            invite("");
                            change("/invites/" + i.id, {}, "DELETE");
                          }}
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {w.members.map((m: any) => (
                  <div className="row flexible" key={m.uid}>
                    {avatar(m.user.name)}
                    {m.user.name}{" "}
                    {presence.some((p) => p.uid === m.uid)
                      ? "● Online "
                      : "Offline "}
                    {w.resources
                      .filter((x: any) =>
                        presence.some((p) => p.uid === m.uid && p.rid === x.id),
                      )
                      .map((x: any) => x.name)
                      .join(", ")}{" "}
                    · {m.role}
                    {admin &&
                      m.role !== "OWNER" &&
                      (role === "OWNER" || m.role !== "ADMIN") && (
                        <select
                          aria-label="Member role"
                          value={m.role}
                          onChange={(e) => {
                            if (confirm("Change access?"))
                              change("/members/" + m.uid, {
                                role: e.target.value,
                              });
                          }}
                        >
                          {[
                            "MEMBER",
                            "VIEWER",
                            ...(role === "OWNER" ? ["ADMIN"] : []),
                            "REMOVE",
                          ].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      )}
                  </div>
                ))}
              </>
            ) : rid === "Settings" ? (
              <>
                {admin ? (
                  <Form
                    fields={{ name: w.name, description: w.description }}
                    label="Update workspace"
                    submit={(b) => change("", b, "PATCH")}
                  />
                ) : (
                  <p>{w.description || w.name}</p>
                )}
                <button
                  className="danger"
                  onClick={() => {
                    if (confirm("Are you sure? This cannot be undone."))
                      role === "OWNER"
                        ? change("", {}, "DELETE", true)
                        : change(
                            "/members/" + me.id,
                            { role: "REMOVE" },
                            "POST",
                            true,
                          );
                  }}
                >
                  {role === "OWNER" ? "Delete" : "Leave"} workspace
                </button>
              </>
            ) : (
              <>
                {rid !== "Activity" && (
                  <>
                    <div className="welcome">
                      <small>Workspace overview</small>
                      <h2>{w.name}</h2>
                    </div>
                    <p>
                      {w.description ||
                        "Invite your team or open a resource below."}
                    </p>
                    <div className="gridCards">
                      {w.resources.map((x: any) => (
                        <button key={x.id} onClick={() => go(x.id)}>
                          <span className="kind" data-kind={x.kind}>
                            <Icon name={x.kind} />
                            {x.kind}
                          </span>
                          <h3>{x.name}</h3>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <h3>Activity</h3>
                {w.events.map((e: any) => (
                  <p key={e.id}>
                    {e.text} · <small>{date(e.created)}</small>
                  </p>
                ))}
              </>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

import { Icon } from "./ui";
