// Merge the latest page with the live stream by server-assigned ID.
import { useState, useEffect, useRef } from "react";
import { api, toast, date, avatar } from "./ui";
export default function Chat({ r, w, me, socket, write, go, online }: any) {
  const [list, set] = useState<any[]>([]),
    [text, type] = useState(""),
    [reply, to] = useState<any>(),
    [typing, show] = useState(""),
    [busy, wait] = useState(false),
    [older, more] = useState(false);
  const bottom = useRef<HTMLDivElement>(null),
    last = useRef(0),
    nonce = useRef("");
  const url = "/resources/" + r.id + "/messages";
  function merge(rows: any[]) {
    set((old) =>
      Array.from(
        new Map([...old, ...rows].map((m) => [m.id, m])).values(),
      ).sort((a, b) => a.id - b.id),
    );
  }
  async function load(before?: number) {
    const rows = await api(url + (before ? "?before=" + before : ""));
    merge(rows);
    more(rows.length === 40);
    if (!before) {
      setTimeout(() => bottom.current?.scrollIntoView(), 90);
      await api("/resources/" + r.id + "/visit", {});
    }
  }
  useEffect(() => {
    let timer: any;
    function receive(m: any) {
      if (m.rid === r.id) {
        merge([m]);
        api("/resources/" + r.id + "/visit", {}).catch(toast);
        setTimeout(() => bottom.current?.scrollIntoView(), 30);
      }
    }
    function hint(n: string) {
      show(n + " is typing…");
      clearTimeout(timer);
      timer = setTimeout(() => show(""), 1700);
    }
    function history(id: number) {
      set((old) => old.filter((x) => x.id !== id));
      load(id + 1).catch(toast);
    }
    socket.on("message", receive).on("history", history).on("typing", hint);
    load().catch(toast);
    return () => {
      clearTimeout(timer);
      socket
        .off("message", receive)
        .off("history", history)
        .off("typing", hint);
    };
  }, [online]);
  async function send() {
    if (!text.trim() || busy || !online) return;
    wait(true);
    try {
      const ack = await socket
        .timeout(5000)
        .emitWithAck("send", {
          rid: r.id,
          body: text,
          reply: reply?.id,
          nonce: (nonce.current ||= crypto.randomUUID()),
        });
      if (ack.error) throw Error(ack.error);
      type("");
      to(null);
      nonce.current = "";
    } catch (e) {
      toast(e);
    } finally {
      wait(false);
    }
  }
  const mention = text.match(/@([^\s@]*)$/);
  return (
    <section className="stack grow chat">
      <div className="grow overflow-auto">
        {older && (
          <button onClick={() => load(list[0]?.id).catch(toast)}>
            Earlier messages ↑
          </button>
        )}
        {!list.length && <p>Welcome to #{r.name}. No messages yet.</p>}
        {list.map((m) => {
          const update = (b: any) => api(url + "/" + m.id, b).catch(toast);
          const card = w.resources.find((x: any) => x.id === m.shared);
          return (
            <article className="row msg" key={m.id}>
              {avatar(m.user.name)}
              <div className="grow">
                <b>{m.user.name}</b>{" "}
                <small>
                  {date(m.created)} {m.edited && "edited"}
                </small>
                {m.reply && (
                  <blockquote>
                    ↳{" "}
                    {list.find((x) => x.id === m.reply)?.body.slice(0, 100) ||
                      "Message " + m.reply}
                  </blockquote>
                )}
                {card && (
                  <button className="block btn" onClick={() => go(card.id)}>
                    {card.kind} · {card.name} ↗
                  </button>
                )}
                {m.body.startsWith("```") ? (
                  <pre>{m.body.slice(3).replace(/```$/, "")}</pre>
                ) : (
                  <p className="whitespace-pre-wrap">{m.body}</p>
                )}
                <div className="row flexible actions">
                  {["👍", "❤️", "🎉"].map((emoji) => {
                    const count = m.reactions.filter(
                      (a: any) => a.emoji === emoji,
                    ).length;
                    return (
                      (write || count > 0) && (
                        <button
                          disabled={!write}
                          key={emoji}
                          onClick={() => update({ emoji })}
                        >
                          {emoji}
                          {count || ""}
                        </button>
                      )
                    );
                  })}
                  {write && <button onClick={() => to(m)}>Reply</button>}
                  <button
                    onClick={() =>
                      navigator.clipboard
                        .writeText(m.body)
                        .then(() => toast("Copied"))
                        .catch(toast)
                    }
                  >
                    Copy
                  </button>
                  {write && m.uid === me.id && (
                    <>
                      <button
                        onClick={() => {
                          const body = prompt("Edit message", m.body);
                          if (body) update({ body });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() =>
                          confirm("Delete message?") && update({ remove: true })
                        }
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        <div ref={bottom} />
      </div>
      {write ? (
        <div>
          <small>{typing}</small>
          {reply && (
            <button onClick={() => to(null)}>
              Replying to {reply.user.name} ×
            </button>
          )}
          {mention &&
            w.members
              .filter((m: any) =>
                m.user.name.toLowerCase().startsWith(mention[1].toLowerCase()),
              )
              .map((m: any) => (
                <button
                  key={m.uid}
                  onClick={() =>
                    type(
                      text.slice(0, -mention[0].length) +
                        "@" +
                        m.user.name +
                        " ",
                    )
                  }
                >
                  {m.user.name}
                </button>
              ))}
          <div className="row">
            <textarea
              aria-label="Message"
              disabled={busy}
              value={text}
              placeholder={"Message #" + r.name + " · @mention"}
              onChange={(e) => {
                type(e.target.value);
                nonce.current = "";
                if (Date.now() - last.current > 900) {
                  socket.volatile.emit("typing");
                  last.current = Date.now();
                }
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button
              className="primary"
              disabled={!online || busy || !text.trim()}
              onClick={send}
            >
              {busy ? "Sending…" : "Send ↑"}
            </button>
          </div>
        </div>
      ) : (
        <small>View only</small>
      )}
    </section>
  );
}
