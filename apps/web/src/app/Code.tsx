// Single-file editing with local Monaco assets. Run updates carry snapshot IDs.
import Editor, { loader } from "@monaco-editor/react";
import { useState, useEffect, useRef } from "react";
import { api, toast } from "./ui";
import { download } from "./Shared";
loader.config({ paths: { vs: location.origin + "/vs" } });
const formats: Record<string, string> = {
  javascript: "js",
  typescript: "ts",
  python: "py",
  java: "java",
  cpp: "cpp",
};
export default function Code({ r, write, p, socket, share }: any) {
  const model = p.document.getText("source"),
    meta = p.document.getMap("settings");
  const [lang, language] = useState("javascript"),
    [size, font] = useState(15),
    [theme, setTheme] = useState("vs-dark"),
    [input, stdin] = useState(""),
    [result, show] = useState<any>(),
    [source, set] = useState(model.toString()),
    [ready, mark] = useState(false);
  const dispose = useRef(() => {}),
    url = "/resources/" + r.id + "/run";
  useEffect(() => {
    const changed = () =>
      language(
        Object.hasOwn(formats, meta.get("language"))
          ? meta.get("language")
          : "javascript",
      );
    const text = () => set(model.toString());
    const refresh = () =>
      api(url)
        .then((v) =>
          show((prev: any) =>
            !prev?.run || v.run?.id >= prev.run.id ? v : prev,
          ),
        )
        .catch(toast);
    changed();
    refresh();
    meta.observe(changed);
    model.observe(text);
    socket.on("result", refresh).on("connect", refresh);
    const style = document.createElement("style");
    document.head.append(style);
    function styles() {
      const css: string[] = [];
      p.awareness.getStates().forEach((v: any, id: number) => {
        if (!v.user || !Number.isSafeInteger(id)) return;
        const color = ["#cd3882", "#247cdd", "#7e55d9", "#00916b"][id % 4];
        const name = String(v.user.name)
          .replace(/[^\p{L}\p{N} ]/gu, "")
          .slice(0, 32);
        css.push(
          ".yRemoteSelection-" +
            id +
            "{background:" +
            color +
            "45}.yRemoteSelectionHead-" +
            id +
            "{position:relative;border-left:2px solid " +
            color +
            "}.yRemoteSelectionHead-" +
            id +
            '::after{content:"' +
            name +
            '";background:' +
            color +
            ";color:white;font:11px sans-serif;position:absolute;bottom:90%;left:0;padding:2px;z-index:5}",
        );
      });
      style.textContent = css.join("");
    }
    styles();
    p.awareness.on("change", styles);
    return () => {
      dispose.current();
      meta.unobserve(changed);
      model.unobserve(text);
      socket.off("result", refresh).off("connect", refresh);
      p.awareness.off("change", styles);
      style.remove();
    };
  }, []);
  const run = result?.run;
  return (
    <>
      <div className="strip row flexible">
        <select
          aria-label="Language"
          disabled={!write}
          value={lang}
          onChange={(e) => meta.set("language", e.target.value)}
        >
          {Object.keys(formats).map((k, i) => (
            <option key={k} value={k}>
              {["JavaScript", "TypeScript", "Python", "Java", "C++"][i]}
            </option>
          ))}
        </select>
        <button onClick={() => font(Math.max(11, size - 1))}>A−</button>
        <button onClick={() => font(Math.min(28, size + 1))}>A+</button>
        <button onClick={() => setTheme(theme === "vs" ? "vs-dark" : "vs")}>
          Theme
        </button>
        <button
          onClick={() =>
            navigator.clipboard
              .writeText(source)
              .then(() => toast("Copied"))
              .catch(toast)
          }
        >
          Copy
        </button>
        <button
          onClick={() =>
            download(
              (lang === "java" ? "Main" : r.name) + "." + formats[lang],
              source,
            )
          }
        >
          Download
        </button>
        {write && (
          <button
            disabled={!source.trim()}
            onClick={() => share("\x60\x60\x60" + lang + "\n" + source)}
          >
            Share snippet
          </button>
        )}
        <button
          className="primary"
          disabled={!write || !ready || !result?.enabled || !source.trim()}
          onClick={() =>
            api(url, { source, language: lang, stdin: input }).catch(toast)
          }
        >
          Run ▶
        </button>
        {!result?.enabled && (
          <small>Run requires a configured Judge0 sandbox.</small>
        )}
      </div>
      <div className="grow" data-ready={ready}>
        <Editor
          height="100%"
          theme={theme}
          language={lang}
          options={{
            readOnly: !write || !ready,
            fontSize: size,
            minimap: { enabled: false },
            automaticLayout: true,
            padding: { top: 22 },
          }}
          onMount={async (editor) => {
            try {
              const { MonacoBinding } = await import("y-monaco");
              const m = editor.getModel();
              if (!m || m.isDisposed()) return;
              const binding = new MonacoBinding(
                model,
                m,
                new Set([editor]),
                p.awareness,
              );
              dispose.current = () => binding.destroy();
              mark(true);
            } catch (e) {
              toast(e);
            }
          }}
        />
      </div>
      <div className="row strip">
        <textarea
          aria-label="Standard input"
          placeholder="Standard input"
          style={{ width: "32%" }}
          value={input}
          onChange={(e) => stdin(e.target.value)}
        />
        <div className="grow">
          <strong>{run ? "#" + run.id + " " + run.status : "Output"}</strong>
          {run &&
            (run.source !== source || lang !== run.language) &&
            " · Earlier code snapshot"}
          <pre style={{ maxHeight: 120 }}>{run?.output}</pre>
        </div>
      </div>
    </>
  );
}
