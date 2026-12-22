"use client";
import { previewPath } from "@/lib/renderer";
import { useRef, useState, useEffect } from "react";
import { Plus, ChevronsLeftRight, Layers3, Check } from "lucide-react";
import { Engine } from "@/lib/renderer";
import type { Room, Product, Design, Point } from "@/lib/types";

export default function Viewport({
  room,
  products,
  design,
  active,
  select,
  zoom = 1,
  compare = false,
  markers = true,
  fit = false,
}: {
  room: Room;
  products: Product[];
  design: Design;
  active?: string;
  select?: (id: string) => void;
  zoom?: number;
  compare?: boolean;
  markers?: boolean;
  fit?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    box = useRef<HTMLDivElement>(null),
    engine = useRef<Engine | null>(null);
  const [ratio, setRatio] = useState(1.5),
    [bounds, setBounds] = useState([1, 1]),
    [split, setSplit] = useState(50),
    [error, setError] = useState(""),
    [hover, highlight] = useState(""),
    [ready, setReady] = useState(false);
  const [pan, move] = useState([0, 0]),
    drag = useRef<number[]>([]);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      setBounds([e.contentRect.width, e.contentRect.height]),
    );
    observer.observe(box.current!);
    try {
      engine.current = new Engine(canvas.current!);
    } catch {
      setError(
        "WebGL 2 is unavailable. Enable hardware acceleration and reload.",
      );
    }
    return () => {
      observer.disconnect();
      engine.current?.dispose();
    };
  }, []);
  useEffect(() => {
    move([0, 0]);
  }, [zoom, room]);
  // Match the whole displayed photo, including overflow on narrow touch screens.
  const [w, h] = bounds;
  const width = (fit ? Math.min(w, h * ratio) : Math.max(w, h * ratio)) * zoom,
    height = width / ratio;
  useEffect(() => {
    let stopped = false;
    const timer = requestAnimationFrame(() => {
      engine.current
        ?.render(
          room,
          design,
          products,
          Math.min(
            2800,
            Math.max(1280, Math.max(width, height) * devicePixelRatio),
          ),
        )
        .then((img) => {
          if (img && !stopped) {
            setError("");
            setReady(true);
          }
        })
        .catch((e) => {
          if (!stopped) setError(e.message);
        });
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(timer);
    };
  }, [room, design, products, width, height]);
  const x = (w - width) / 2 + pan[0],
    y = (h - height) / 2 + pan[1];
  function hit(e: React.PointerEvent) {
    const r = canvas.current!.getBoundingClientRect();
    return (
      engine.current?.pick(
        (e.clientX - r.left) / r.width,
        (e.clientY - r.top) / r.height,
      ) ?? ""
    );
  }
  const outline = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const mask = engine.current?.masks.get(hover);
    const c = outline.current;
    if (!mask || !c) return;
    c.width = Math.min(mask.width, 1200);
    c.height = Math.round((c.width * mask.height) / mask.width);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(mask, 0, 0, c.width, c.height);
    const pixels = ctx.getImageData(0, 0, c.width, c.height);
    const src = new Uint8ClampedArray(pixels.data);
    const dx = 8,
      dy = dx * c.width;
    for (let i = 0; i < src.length; i += 4) {
      const edge =
        src[i] > 128 &&
        [src[i - dx], src[i + dx], src[i - dy], src[i + dy]].some(
          (v) => v < 128,
        );
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
      pixels.data[i + 3] = edge ? 205 : src[i] * 0.055;
    }
    ctx.putImageData(pixels, 0, 0);
  }, [hover, room, compare, markers]);
  const clamp = (n: number, m: number) =>
    Math.sign(n) * Math.min(Math.abs(n), Math.max(0, m));
  return (
    <div className="viewport" ref={box}>
      <div
        style={{
          position: "absolute",
          left: x,
          top: y,
          width,
          height,
          touchAction: "none",
          cursor: hover ? "pointer" : zoom > 1 ? "grab" : "default",
        }}
        onPointerMove={(e) => {
          if (drag.current.length) {
            const [a, b, c, d] = drag.current;
            move([
              clamp(e.clientX - a + c, (width - w) / 2),
              clamp(e.clientY - b + d, (height - h) / 2),
            ]);
          } else if (e.pointerType === "mouse" && !compare && select)
            highlight(hit(e));
        }}
        onPointerLeave={() => highlight("")}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX, e.clientY, ...pan];
        }}
        onPointerCancel={() => (drag.current = [])}
        onPointerUp={(e) => {
          const [a, b] = drag.current;
          drag.current = [];
          const id = hit(e);
          if (id && !compare && Math.hypot(e.clientX - a, e.clientY - b) < 6)
            select?.(id);
        }}
      >
        <img
          className="photo"
          src={previewPath(room.image)}
          alt={room.name}
          draggable={false}
          onLoad={(e) =>
            setRatio(
              e.currentTarget.naturalWidth / e.currentTarget.naturalHeight,
            )
          }
        />
        <canvas
          ref={canvas}
          className="photo"
          style={
            compare
              ? { clipPath: "inset(0 0 0 " + ((w * split) / 100 - x) + "px)" }
              : undefined
          }
        />
        {hover && markers && !compare && (
          <canvas ref={outline} className="photo" aria-hidden />
        )}
        {markers &&
          !compare &&
          select &&
          room.surfaces.map((s) => {
            const pin: Point = s.pin ?? [0.5, 0.5];
            const chosen = active === s.id;
            const px = pin[0] * width + x,
              py = pin[1] * height + y;
            if (px < 14 || px > w - 14 || py < 0 || py > h) return null;
            const top = Math.max(
              px < 180 || px > w - 80 ? (w < 500 ? 72 : 96) : 23,
              Math.min(h - 96, py),
            );
            return (
              <button
                key={s.id}
                aria-label={"Select " + s.name}
                className={
                  "pin " +
                  (chosen ? "chosen " : "") +
                  (hover === s.id ? "hot" : "")
                }
                style={{
                  left:
                    Math.max(
                      chosen ? 55 : 18,
                      Math.min(w - (chosen ? 55 : 18), px),
                    ) - x,
                  top: top - y,
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerUp={(e) => e.stopPropagation()}
                onClick={() => select(s.id)}
              >
                {chosen ? <Layers3 /> : design[s.id] ? <Check /> : <Plus />}
                <span>{s.name}</span>
              </button>
            );
          })}
      </div>
      {compare && (
        <>
          <b className="tag left">Before</b>
          <b className="tag right">After</b>
          <div className="split" style={{ left: split + "%" }}>
            <ChevronsLeftRight />
          </div>
          <input
            className="divider"
            aria-label="Before and after"
            type="range"
            min="0"
            max="100"
            value={split}
            onChange={(e) => setSplit(+e.target.value)}
          />
        </>
      )}
      {(!ready || error) && (
        <div className="notice">{error || "Rendering room…"}</div>
      )}
    </div>
  );
}
