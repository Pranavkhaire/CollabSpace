// Shared controls and HTTP boundary.
import { useState } from "react";
export const host = process.env.NEXT_PUBLIC_API ?? "";
export async function api(
  path: string,
  data?: unknown,
  method = data === undefined ? "GET" : "POST",
) {
  const res = await fetch(host + "/api" + path, {
    credentials: "include",
    method,
    headers: { "Content-Type": "application/json", "X-CS": "1" },
    body: JSON.stringify(data),
  });
  const v = await res.json();
  if (!res.ok) {
    if (res.status === 401 && path != "/login")
      window.dispatchEvent(new Event("expired"));
    throw Error(v.error);
  }
  return v;
}
let timer: ReturnType<typeof setTimeout>;
export function toast(v: unknown) {
  const t = document.getElementById("toast")!;
  t.textContent = v instanceof Error ? v.message : String(v);
  clearTimeout(timer);
  timer = setTimeout(() => (t.textContent = ""), 4200);
}
export function Logo() {
  return (
    <b className="logo row">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
      >
        <path d="M6 20L20 6M10 30L30 10" stroke="#6444ef" />
        <path d="M21 32L32 21" stroke="#ac91ff" />
      </svg>
      CollabSpace
    </b>
  );
}
export function Form({
  fields,
  label,
  submit,
}: {
  fields: Record<string, string>;
  label: string;
  submit: (b: any) => Promise<unknown>;
}) {
  const [busy, set] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        set(true);
        try {
          await submit(Object.fromEntries(new FormData(e.currentTarget)));
        } catch (e) {
          toast(e);
        } finally {
          set(false);
        }
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <label key={k}>
          {(
            {
              current: "Current password",
              password: "Password (8+ characters)",
              name: "Name",
            } as any
          )[k] || k}
          <input
            name={k}
            type={
              ["password", "current"].includes(k)
                ? "password"
                : k === "email"
                  ? "email"
                  : "text"
            }
            defaultValue={v}
            required={k !== "description"}
          />
        </label>
      ))}
      <button disabled={busy} className="primary">
        {busy ? "Working…" : label}
      </button>
    </form>
  );
}
export function avatar(name: string) {
  return (
    <span title={name} className="avatar">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}
export function date(s: string) {
  return new Date(s).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
const paths: Record<string, string> = {
  Search: "M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 6",
  List: "M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11",
  Home: "M3 10 12 3l9 7v10h-6v-7H9v7H3Z",
  Panel: "M3 4h18v16H3zM9 4v16",
  Inbox: "M3 14 6 4h12l3 10v6H3zM3 14h6q3 6 6 0h6",
  Plus: "M12 4v16M4 12h16",
  Arrow: "M4 12h16m-7-7 7 7-7 7",
  Close: "M6 6l12 12M18 6 6 18",
  Chat: "M4 9h16M3 15h16M10 3 6 21M18 3l-4 18",
  Document: "M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4",
  Board: "M3 3h18v12l-6 6H3zM15 21v-6h6M7 8h9M7 12h4",
  Code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  Overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  Members:
    "M3 20a6 6 0 0 1 12 0M9 4a4 4 0 1 1-.01 0M16 5q6 3 0 6M17 14q4 1 4 6",
  Activity: "M2 12h5l3-9 4 18 3-9h5",
  Settings:
    "M4 7h6m4 0h6M4 17h10m4 0h2M12 5a2 2 0 1 1-.01 0M16 15a2 2 0 1 1-.01 0",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden
      className="glyph"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
