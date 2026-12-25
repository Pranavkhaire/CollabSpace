import dynamic from "next/dynamic";
const Code = dynamic(() => import("./Code"), { ssr: false });
const Board = dynamic(() => import("./Board"), { ssr: false });
// Providers live as long as their open editor, including temporary disconnections.
import { useState, useEffect } from "react";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { host, avatar, toast } from "./ui";
import Doc from "./Doc";
export function download(filename: string, text: string) {
  const a = document.createElement("a");
  a.download = filename;
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function Shared(props: any) {
  const { me, r } = props;
  const [p, set] = useState<HocuspocusProvider>(),
    [status, label] = useState("Connecting"),
    [people, list] = useState<any[]>([]);
  useEffect(() => {
    const provider = new HocuspocusProvider({
      name: r.kind + ":" + r.id,
      url: (host || location.origin).replace(/^http/, "ws") + "/sync",
      token: "session",
      onSynced: () => {
        set(provider);
        label("Synced");
      },
      onDisconnect: () => label("Offline · retrying"),
      onAuthenticationFailed: () => label("Access denied"),
      onUnsyncedChanges: ({ number }) => label(number ? "Syncing…" : "Synced"),
      onAwarenessChange: ({ states }) => list(states.filter((s) => s.user)),
    });
    provider.setAwarenessField("user", {
      id: me.id,
      name: me.name,
      color: ["#b84676", "#146cba", "#8042ca", "#13856d"][
        provider.document.clientID % 4
      ],
    });
    return () => {
      provider.destroy();
      provider.document.destroy();
    };
  }, []);
  return (
    <div className="stack grow shared">
      <div className="row flexible strip">
        <small>
          {status} · {props.write ? "Editing" : "View only"} ·{" "}
          {new Date(r.updated).toLocaleString()}
        </small>
        {people.map((s: any) => (
          <span key={s.clientId}>{avatar(s.user.name)}</span>
        ))}
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(location.href)
              .then(() => toast("Link copied"))
              .catch(toast)
          }
        >
          Copy link
        </button>
      </div>
      {p ? (
        r.kind === "Code" ? (
          <Code {...props} p={p} />
        ) : r.kind === "Board" ? (
          <Board {...props} p={p} />
        ) : (
          <Doc {...props} p={p} />
        )
      ) : (
        <button onClick={() => location.reload()}>Retry connection</button>
      )}
    </div>
  );
}
