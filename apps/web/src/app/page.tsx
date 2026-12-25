"use client";
// One client session across deep links, invitations and workspace tools.
import { useState, useEffect, useRef } from "react";
import Landing from "./Landing";
import { api, avatar, Form, Logo, toast, date } from "./ui";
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
          <div className="wrap stack">
            <h2>Welcome, {me.name}</h2>
            <div className="row flexible">
              <input
                className="grow"
                aria-label="Search workspaces"
                placeholder="Search workspaces"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              <button className="btn" onClick={() => open("Join workspace")}>
                Join workspace
              </button>
              <button
                className="primary"
                onClick={() => open("Create workspace")}
              >
                Create workspace
              </button>
            </div>
            <div className="gridCards">
              {me.spaces
                .filter((s: any) =>
                  s.name.toLowerCase().includes(q.toLowerCase()),
                )
                .map((s: any) => (
                  <button key={s.id} onClick={() => (location.hash = s.id)}>
                    <span className="tile">{s.name[0]}</span>
                    {s.role}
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
                    className="btn"
                    key={x.rid}
                    onClick={() =>
                      (location.hash = x.resource.sid + "/" + x.rid)
                    }
                  >
                    {x.resource.kind} · {x.resource.name} · {date(x.seen)}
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
                ×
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
