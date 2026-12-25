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
