// Judge0 is an external sandbox. Source is data and is never evaluated on this host.
import type { Router } from "express";
import { check, db, env, limit, str } from "./core.js";
import { info } from "./sync.js";
import { io } from "./chat.js";
const languages: Record<string, RegExp> = {
  javascript: /^JavaScript/i,
  typescript: /^TypeScript/i,
  cpp: /^C\+\+ /,
  python: /^Python .*3\./,
  java: /^Java /,
};
async function judge(path: string, signal: AbortSignal, body?: unknown) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (env.JUDGE_HOST) {
    headers["X-RapidAPI-Host"] = env.JUDGE_HOST;
    headers["X-RapidAPI-Key"] = env.JUDGE_KEY || "";
  } else if (env.JUDGE_KEY) headers["X-Auth-Token"] = env.JUDGE_KEY;
  const res = await fetch(env.JUDGE_URL!.replace(/\/$/, "") + path, {
    signal,
    headers,
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
    redirect: "error",
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Judge0 quota exceeded"
        : "Judge0 rejected request (" + res.status + ")",
    );
  return res.json() as Promise<any>;
}
async function execute(
  run: { id: number; rid: string; language: string; source: string },
  stdin: string,
) {
  const signal = AbortSignal.timeout(25000);
  let status = "",
    output = "";
  try {
    const options = await judge("/languages", signal);
    const language_id = options.find((l: any) =>
      languages[run.language].test(l.name),
    )?.id;
    if (!language_id) throw Error("Language unavailable on this runner");
    const result = await judge("/submissions?wait=false", signal, {
      source_code: run.source,
      language_id,
      stdin,
      enable_network: false,
      cpu_time_limit: 3,
      wall_time_limit: 8,
      memory_limit: 262144,
      max_file_size: 1024,
    });
    for (;;) {
      await new Promise((r) => setTimeout(r, 800));
      const v = await judge(
        "/submissions/" + encodeURIComponent(result.token),
        signal,
      );
      if (v.status.id < 3) continue;
      status = v.status.description + (v.time ? " · " + v.time + " s" : "");
      output = [v.compile_output, v.stdout, v.stderr, v.message]
        .filter(Boolean)
        .join("\n")
        .slice(0, 48000);
      break;
    }
  } catch (e: any) {
    status = signal.aborted
      ? "Runner timed out"
      : e.message.startsWith("Judge0") || e.message.startsWith("Language")
        ? e.message
        : "Runner unavailable";
  }
  await db.run.updateMany({
    where: { id: run.id },
    data: { status, output: output.replaceAll("\0", "") },
  });
  io.to(run.rid).emit("result");
}
export function runs(api: Router) {
  const path = "/resources/:id/run";
  api.get(path, async (req, res) => {
    const rid = str(req.params.id);
    await info(res.locals.u.id, rid);
    res.json({
      enabled: !!env.JUDGE_URL,
      run: await db.run.findFirst({ where: { rid }, orderBy: { id: "desc" } }),
    });
  });
  api.post(path, async (req, res) => {
    const rid = str(req.params.id),
      uid = res.locals.u.id;
    check((await info(uid, rid, "write")).kind === "Code");
    check(env.JUDGE_URL, 503, "Configure Judge0 to run code");
    limit("run" + uid, 5);
    const { source, language, stdin } = req.body;
    check(
      typeof language === "string" &&
        Object.hasOwn(languages, language) &&
        typeof stdin === "string" &&
        stdin.length <= 8000,
    );
    str(source, 30000);
    const run = await db.run.create({
      data: { uid, rid, source, language, status: "Running" },
    });
    io.to(rid).emit("result");
    res.json({ id: run.id });
    execute(run, stdin).catch(() =>
      console.error("Could not save execution result"),
    );
  });
}
