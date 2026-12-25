// Each object is an independent Y.Map entry. Presence never enters board history.
import Konva from "konva";
import * as Y from "yjs";
import { useEffect, useRef, useState } from "react";
import { toast } from "./ui";
export default function Board({ p, write, r }: any) {
  const box = useRef<HTMLDivElement>(null),
    action = useRef<(s: string) => void>(() => {});
  const [tool, choose] = useState("Select"),
    color = useRef("#6045dc"),
    width = useRef(3);
  useEffect(() => {
    const el = box.current!,
      stage = new Konva.Stage({
        container: el,
        width: el.clientWidth,
        height: el.clientHeight,
      });
    const layer = new Konva.Layer(),
      overlay = new Konva.Layer({ listening: false }),
      tr = new Konva.Transformer({ rotateEnabled: true });
    stage.add(layer, overlay);
    layer.add(tr);
    const map: Y.Map<any> = p.document.getMap("shapes"),
      undo = new Y.UndoManager(map);
    const nodes = new Map<string, Konva.Shape>();
    let mode = write ? "Select" : "Pan",
      drawing = "",
      start = { x: 0, y: 0 },
      last = 0,
      lastMove = 0;
    function select(n?: Konva.Shape) {
      tr.nodes(n ? [n] : []);
      tr.moveToTop();
    }
    function load(id: string) {
      const x = map.get(id),
        old = nodes.get(id);
      if (!x) {
        if (old === tr.nodes()[0]) select();
        old?.destroy();
        nodes.delete(id);
        return;
      }
      const shape =
        old ||
        (x.type === "Circle"
          ? new Konva.Ellipse()
          : x.type === "Arrow"
            ? new Konva.Arrow()
            : x.type === "Line" || x.type === "Pen"
              ? new Konva.Line()
              : x.type === "Text" || x.type === "Sticky"
                ? new Konva.Text()
                : new Konva.Rect());
      const {
        type,
        x: px,
        y: py,
        w,
        h,
        s,
        c,
        text,
        points,
        rotation,
        scaleX,
        scaleY,
      } = x;
      shape.setAttrs({
        id,
        x: px,
        y: py,
        rotation,
        scaleX,
        scaleY,
        stroke: c,
        strokeWidth: s,
        fill: type === "Arrow" ? c : undefined,
        lineCap: "round",
        hitStrokeWidth: 14,
        draggable: mode === "Select" && write,
      });
      if (type === "Circle")
        shape.setAttrs({ radiusX: Math.abs(w), radiusY: Math.abs(h) });
      else if (type === "Text" || type === "Sticky")
        shape.setAttrs({
          text,
          fontSize: 20,
          padding: 12,
          width: 190,
          fill: c,
          strokeEnabled: false,
          fontFamily: "Arial",
          height: type === "Sticky" ? 160 : undefined,
        });
      else if (type === "Rectangle") shape.setAttrs({ width: w, height: h });
      else shape.setAttrs({ points });
      if (!old) {
        if (type === "Sticky")
          shape.sceneFunc((ctx, sh) => {
            ctx.fillStyle = "#ffec92";
            ctx.fillRect(0, 0, 190, 160);
            ctx.fillStyle = c;
            ctx.font = "18px Arial";
            text
              .match(/.{1,17}/g)
              ?.slice(0, 6)
              .forEach((line: string, i: number) =>
                ctx.fillText(line, 10, 27 + i * 22),
              );
          });
        nodes.set(id, shape);
        layer.add(shape);
        shape.on("dragmove transform dragend transformend", (e) => {
          if (
            !write ||
            !map.has(id) ||
            (!e.type.endsWith("end") && Date.now() - lastMove < 45)
          )
            return;
          lastMove = Date.now();
          map.set(id, {
            ...map.get(id),
            x: shape.x(),
            y: shape.y(),
            rotation: shape.rotation(),
            scaleX: shape.scaleX(),
            scaleY: shape.scaleY(),
          });
        });
      }
      tr.moveToTop();
    }
    const observer = (e: Y.YMapEvent<any>) => e.keysChanged.forEach(load);
    map.forEach((_, key) => load(key));
    map.observe(observer);
    function cursors() {
      overlay.destroyChildren();
      p.awareness.getStates().forEach((state: any, id: number) => {
        if (id === p.document.clientID || !state.at || !state.user) return;
        overlay.add(
          new Konva.Text({
            x: state.at.x,
            y: state.at.y,
            text: "➤ " + state.user.name,
            fill: state.user.color,
            fontSize: 16,
          }),
        );
      });
    }
    p.awareness.on("change", cursors);
    const resize = new ResizeObserver(() =>
      stage.size({ width: el.clientWidth, height: el.clientHeight }),
    );
    resize.observe(el);
    function zoom(z: number) {
      const scale = Math.min(6, Math.max(0.08, z));
      stage.scale({ x: scale, y: scale });
    }
    function change(t: string) {
      mode = t;
      choose(t);
      stage.draggable(t === "Pan");
      select();
      nodes.forEach((n) => n.draggable(write && t === "Select"));
    }
    change(mode);
    action.current = (t) => {
      const n = tr.nodes()[0],
        id = n?.id();
      if (t === "+" || t === "−")
        return zoom(stage.scaleX() * (t === "+" ? 1.2 : 1 / 1.2));
      if (t === "Fit" || t === "PNG") {
        select();
        if (!nodes.size) return toast("The board is empty");
        const b = layer.getClientRect({ relativeTo: stage });
        if (t === "Fit") {
          zoom(
            Math.min(
              (stage.width() - 50) / b.width,
              (stage.height() - 50) / b.height,
            ),
          );
          stage.position({
            x: 25 - b.x * stage.scaleX(),
            y: 25 - b.y * stage.scaleY(),
          });
        } else {
          const a = document.createElement("a");
          a.download = r.name + ".png";
          const clone = layer.clone();
          const temp = new Konva.Stage({
            container: document.createElement("div"),
            width: 1,
            height: 1,
          });
          temp.add(clone);
          a.href = clone.toDataURL({
            x: b.x - 15,
            y: b.y - 15,
            width: b.width + 30,
            height: b.height + 30,
            pixelRatio: Math.min(2, 4050 / Math.max(b.width, b.height)),
          });
          a.click();
          temp.destroy();
        }
        return;
      }
      if (t === "Pan" || t === "Select") return change(t);
      if (!write) return;
      if (t === "Undo") return undo.undo();
      if (t === "Redo") return undo.redo();
      if (t === "Clear") {
        if (confirm("Clear the board for everyone?")) map.clear();
        return;
      }
      if (t === "Duplicate" || t === "Delete") {
        if (!id || !map.has(id)) return toast("Select an object first");
        if (t === "Delete") map.delete(id);
        else {
          const x = map.get(id);
          map.set(crypto.randomUUID(), { ...x, x: x.x + 25, y: x.y + 25 });
        }
        return;
      }
      change(t);
    };
    stage.on("pointerdown", (e) => {
      if (!write || mode === "Pan" || e.target.getParent() === tr) return;
      const id = e.target.id();
      if (mode === "Select") return select(nodes.get(id));
      if (mode === "Eraser") {
        if (id) map.delete(id);
        return;
      }
      start = stage.getRelativePointerPosition()!;
      const note = mode === "Sticky" || mode === "Text",
        text = note ? prompt("Enter text") : "";
      if (note && !text) return;
      drawing = crypto.randomUUID();
      undo.stopCapturing();
      map.set(drawing, {
        type: mode,
        ...start,
        w: 2,
        h: 2,
        points: [0, 0, 1, 1],
        s: width.current,
        c: color.current,
        text,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      });
      if (note) drawing = "";
    });
    function move(end = false) {
      const pos = stage.getRelativePointerPosition();
      if (!pos || (!end && Date.now() - last < 32)) return;
      last = Date.now();
      p.setAwarenessField("at", pos);
      const x = map.get(drawing);
      if (!x) return;
      const w = pos.x - start.x,
        h = pos.y - start.y;
      map.set(drawing, {
        ...x,
        w,
        h,
        points: mode === "Pen" ? [...x.points, w, h] : [0, 0, w, h],
      });
    }
    stage.on("pointermove", () => move());
    stage.on("pointerup pointercancel", () => {
      if (drawing) move(true);
      drawing = "";
    });
    return () => {
      resize.disconnect();
      map.unobserve(observer);
      undo.destroy();
      p.awareness.off("change", cursors);
      stage.destroy();
    };
  }, [p, write]);
  return (
    <>
      <div className="strip row flexible">
        {[
          ...(write
            ? [
                "Select",
                "Pen",
                "Eraser",
                "Rectangle",
                "Circle",
                "Line",
                "Arrow",
                "Text",
                "Sticky",
                "Duplicate",
                "Delete",
                "Undo",
                "Redo",
                "Clear",
              ]
            : []),
          "Pan",
          "−",
          "+",
          "Fit",
          "PNG",
        ].map((t) => (
          <button
            className={tool === t ? "active" : ""}
            key={t}
            onClick={() => action.current(t)}
          >
            {t}
          </button>
        ))}
        {write && (
          <>
            <input
              style={{ width: 42, padding: 0 }}
              aria-label="Color"
              type="color"
              defaultValue={color.current}
              onChange={(e) => (color.current = e.target.value)}
            />
            <input
              aria-label="Stroke width"
              style={{ width: 90 }}
              type="range"
              min={1}
              max={18}
              defaultValue={3}
              onChange={(e) => (width.current = Number(e.target.value))}
            />
          </>
        )}
      </div>
      <div
        className="grow overflow-hidden"
        style={{
          touchAction: "none",
          background:
            "radial-gradient(#dad8e8 1px, transparent 1px) 0 0 / 18px 18px,white",
        }}
        ref={box}
      />
    </>
  );
}
