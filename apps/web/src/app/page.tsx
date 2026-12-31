"use client";
// One client session across deep links, invitations and workspace tools.
import { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import Landing from "./Landing";
import { api, avatar, Icon, Form, Logo, toast, date } from "./ui";
import Workspace from "./Workspace";
export default function Page() {
  const [me, user] = useState<any>(),
    [modal, open] = useState(""),
    [route, go] = useState(""),
    dialog = useRef<HTMLDialogElement>(null);
  const [sid, rid] = route.split("/");
  const space = me?.spaces.find((s: any) => s.id === sid);
  async function refresh() {
    user(await api("/me"));
  }
  useEffect(() => {
    const hash = () => go(location.hash.slice(1)),
      expire = () => user(null);
    hash();
    refresh().catch(() => user(null));
    window.addEventListener("expired", expire);
    window.addEventListener("hashchange", hash);
    return () => {
      window.removeEventListener("expired", expire);
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (sid === "join" && rid) open(me ? "Join workspace" : "Sign in");
  }, [sid, rid, me?.id]);
  async function save(b: any) {
    if (modal === "Sign in" || modal === "Get started")
      await api(modal === "Sign in" ? "/login" : "/register", b);
    else if (modal === "Create workspace" || modal === "Join workspace") {
      const v = b.invitation
        ? await api("/join", { token: b.invitation.split("/").pop() })
        : await api("/spaces", b);
      location.hash = v.id;
    } else await api("/me", { name: me.name, theme: me.theme, ...b }, "PATCH");
    await refresh();
    open("");
  }
  const fields: Record<string, Record<string, string>> = {
    "Sign in": { email: "", password: "" },
    "Get started": { name: "", email: "", password: "" },
    "Create workspace": { name: "" },
    "Join workspace": { invitation: sid === "join" ? rid : "" },
    Profile: { name: me?.name },
    "Change password": { current: "", password: "" },
  };
  const [list, setList] = useState(false);
  function changeLayout(next: boolean) {
    if (list === next) return;
    if (
      !document.startViewTransition ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setList(next);
      return;
    }
    document.startViewTransition(() => {
      flushSync(() => setList(next));
    });
  }
  const [q, search] = useState("");
  const [recent, visits] = useState<any[]>([]);
  useEffect(() => {
    if (me && !space) api("/recent").then(visits).catch(toast);
  }, [me, sid]);
  const profile = (
    <button onClick={() => open("Profile")} title="Profile">
      {avatar(me?.name || "")}
    </button>
  );
  const alert = <div role="status" id="toast" />;
  return (
    <div className={me?.theme + " min-h-dvh bg-[var(--bg)] text-[var(--ink)]"}>
      {me === undefined ? (
        <div className="wrap animate-pulse">Opening CollabSpace…</div>
      ) : !me ? (
        <Landing auth={open} />
      ) : space ? (
        <Workspace {...{ me, space, rid, open, profile, refresh }} key={sid} />
      ) : (
        <>
          <nav className="row">
            <Logo />
            {profile}
          </nav>
          <div className="wrap stack dashboard">
            <div className="welcome">
              <small>Personal dashboard</small>
              <h2>Welcome, {me.name}</h2>
            </div>
            <div className="row flexible controls">
              <label className="query grow">
                <Icon name="Search" />
                <input
                  className="grow"
                  aria-label="Search workspaces"
                  placeholder="Search workspaces"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <button className="btn" onClick={() => open("Join workspace")}>
                Join workspace
              </button>
              <button
                className="primary"
                onClick={() => open("Create workspace")}
              >
                <Icon name="Plus" /> Create workspace
              </button>
            </div>
            <div className="row">
              <h3 className="grow">Your workspaces</h3>
              <div
                className="switcher"
                role="group"
                aria-label="Workspace layout"
              >
                {["Overview", "List"].map((v, i) => (
                  <button
                    key={v}
                    aria-label={i ? "List view" : "Grid view"}
                    aria-pressed={list === !!i}
                    onClick={() => changeLayout(!!i)}
                  >
                    <Icon name={v} />
                  </button>
                ))}
              </div>
            </div>
            {q &&
              !me.spaces.some((s: any) =>
                s.name.toLowerCase().includes(q.toLowerCase()),
              ) && <p>No workspaces match your search.</p>}
            <div className={"gridCards spaces" + (list ? " rows" : "")}>
              {me.spaces
                .filter((s: any) =>
                  s.name.toLowerCase().includes(q.toLowerCase()),
                )
                .map((s: any) => (
                  <button key={s.id} onClick={() => (location.hash = s.id)}>
                    <span
                      className="tile"
                      style={{
                        backgroundColor:
                          "hsl(" +
                          ((s.name.charCodeAt(0) * 41) % 360) +
                          " 54% 43%)",
                      }}
                    >
                      {s.name.slice(0, 2).toUpperCase()}
                    </span>
                    <small>{s.role}</small>
                    <h3>{s.name}</h3>
                    <p>
                      {s._count.members} on team · {date(s.updated)}
                    </p>
                  </button>
                ))}
            </div>
            {!!recent.length && (
              <>
                <h3>Recently opened</h3>
                {recent.map((x) => (
                  <button
                    className="recent row"
                    key={x.rid}
                    onClick={() =>
                      (location.hash = x.resource.sid + "/" + x.rid)
                    }
                  >
                    <span className="kind" data-kind={x.resource.kind}>
                      <Icon name={x.resource.kind} />
                      {x.resource.kind}
                    </span>
                    <span className="grow truncate">{x.resource.name}</span>
                    <small>{date(x.seen)}</small>
                  </button>
                ))}
              </>
            )}
            {!me.spaces.length && (
              <div className="panel">
                Create your first workspace or paste a teammate’s invitation
                link.
              </div>
            )}
          </div>
        </>
      )}
      <dialog ref={dialog} onCancel={() => open("")}>
        {modal && (
          <div key={modal} className="stack">
            <div className="row">
              <h2 className="grow">{modal}</h2>
              <button aria-label="Close" onClick={() => open("")}>
                <Icon name="Close" />
              </button>
            </div>
            {modal === "Profile" && me && <p>{me.email} · Signed in</p>}
            <Form
              fields={fields[modal]}
              label={
                ["Profile", "Change password"].includes(modal) ? "Save" : modal
              }
              submit={save}
            />
            {!me && (
              <button
                onClick={() =>
                  open(modal === "Sign in" ? "Get started" : "Sign in")
                }
              >
                {modal === "Sign in" ? "Create an account" : "Sign in"}
              </button>
            )}
            {modal === "Profile" && me && (
              <>
                <button
                  onClick={() =>
                    save({
                      theme: me.theme === "dark" ? "light" : "dark",
                    }).catch(toast)
                  }
                >
                  Switch to {me.theme === "dark" ? "light" : "dark"} mode
                </button>
                <button onClick={() => open("Change password")}>
                  Change password
                </button>
                <button
                  className="danger"
                  onClick={() =>
                    api("/logout", {})
                      .then(() => {
                        location.hash = "";
                        open("");
                        user(null);
                      })
                      .catch(toast)
                  }
                >
                  Sign out on all devices
                </button>
              </>
            )}
          </div>
        )}
        {modal && alert}
      </dialog>
      {!modal && alert}
    </div>
  );
}
