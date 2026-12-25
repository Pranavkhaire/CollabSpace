// TipTap renders the shared XML fragment. Version restore is a new CRDT edit.
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import Collaboration from "@tiptap/extension-collaboration";
import Caret from "@tiptap/extension-collaboration-caret";
import { useState } from "react";
import { api, toast, date } from "./ui";
import { download } from "./Shared";
export default function Doc({ r, p, write }: any) {
  const [count, set] = useState(""),
    [versions, show] = useState<any[]>([]);
  const editor = useEditor({
    immediatelyRender: false,
    editable: write,
    extensions: [
      StarterKit.configure({ undoRedo: false, link: { openOnClick: false } }),
      TaskList,
      TaskItem,
      TableKit,
      Collaboration.configure({ document: p.document }),
      Caret.configure({ provider: p, user: p.awareness.getLocalState().user }),
    ],
    onCreate: ({ editor: e }) => set(e.getText()),
    onUpdate: ({ editor: e }) => set(e.getText()),
  });
  if (!editor) return <p>Loading document…</p>;
  const url = "/resources/" + r.id + "/versions";
  const chain = () => editor.chain().focus();
  const buttons: Record<string, () => unknown> = {
    H1: () => chain().toggleHeading({ level: 1 }).run(),
    H2: () => chain().toggleHeading({ level: 2 }).run(),
    P: () => chain().setParagraph().run(),
    Bold: () => chain().toggleBold().run(),
    Italic: () => chain().toggleItalic().run(),
    Underline: () => chain().toggleUnderline().run(),
    Strike: () => chain().toggleStrike().run(),
    "• List": () => chain().toggleBulletList().run(),
    "1. List": () => chain().toggleOrderedList().run(),
    Task: () => chain().toggleTaskList().run(),
    Quote: () => chain().toggleBlockquote().run(),
    Code: () => chain().toggleCodeBlock().run(),
    Link: () => {
      const href = prompt("https:// link");
      if (href === "") chain().unsetLink().run();
      else if (href && /^https?:\/\//.test(href))
        chain().setLink({ href }).run();
    },
    Table: () => chain().insertTable().run(),
    Undo: () => chain().undo().run(),
    Redo: () => chain().redo().run(),
    Snapshot: () =>
      api(url, { text: JSON.stringify(editor.getJSON()) })
        .then(() => toast("Saved version"))
        .catch(toast),
    Versions: () =>
      api(url)
        .then((rows) =>
          rows.length ? show(rows) : toast("No saved snapshots"),
        )
        .catch(toast),
  };
  return (
    <>
      <div className="row flexible strip">
        {write &&
          Object.entries(buttons).map(([k, f]) => (
            <button key={k} onClick={f}>
              {k}
            </button>
          ))}
        <button onClick={() => download(r.name + ".txt", editor.getText())}>
          Export TXT
        </button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      {versions.length > 0 && (
        <div className="overflow-auto">
          {versions.map((v) => (
            <button
              key={v.id}
              onClick={() => {
                if (confirm("Replace the current document for everyone?")) {
                  try {
                    editor.commands.setContent(JSON.parse(v.text), {
                      errorOnInvalidContent: true,
                    });
                    show([]);
                  } catch {
                    toast("Invalid version");
                  }
                }
              }}
            >
              Restore {date(v.created)}
            </button>
          ))}
          <button onClick={() => show([])}>Close</button>
        </div>
      )}
      <div className="grow overflow-auto">
        <EditorContent editor={editor} />
      </div>
      <small className="strip">
        {count.trim() ? count.trim().split(/\s+/).length : 0} words ·{" "}
        {count.length} characters
      </small>
    </>
  );
}
