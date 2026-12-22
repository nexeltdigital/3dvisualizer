"use client";
import { useState, useRef, useEffect } from "react";
import {
  Brush,
  Eraser,
  Undo2,
  Redo2,
  Plus,
  Trash2,
  PenTool,
  Scan,
  MousePointer2,
  Camera,
  UploadCloud,
} from "lucide-react";
import { clientEndpoint } from "@/lib/permissions";
import { maskFor, bitmap, previewPath } from "@/lib/renderer";
import { homography } from "@/lib/projection";
import {
  surfaceNames,
  roomTypes,
  finishFor,
  type Surface,
  type Point,
  type Room,
  type Product,
} from "@/lib/types";
import { Button } from "./ui/button";
import Viewport from "./Viewport";

export function upload(
  file: File,
  staff = false,
  progress?: (s: string) => void,
): Promise<{
  image: string;
  surfaces: Surface[];
  warning: string;
  src: string;
}> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);
    xhr.open("POST", clientEndpoint(staff ? "media" : "analyze"));
    xhr.upload.onprogress = (e) =>
      progress?.(
        e.lengthComputable && e.loaded === e.total
          ? "Detecting surfaces…"
          : "Uploading " + Math.round((100 * e.loaded) / e.total) + "%",
      );
    xhr.onerror = () => reject(Error("Connection lost"));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (!xhr.status || xhr.status >= 400)
          reject(Error(data.error || "Image rejected"));
        else resolve(data);
      } catch {
        reject(Error("Upload failed"));
      }
    };
    xhr.send(form);
  });
}
export function Uploader({
  limit,
  done,
}: {
  limit: number;
  done: (room: Room, warning: string) => void;
}) {
  const [state, report] = useState(""),
    [busy, wait] = useState(false);
  async function read(file?: File) {
    if (!file || busy) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > limit * 1048576
    )
      return report("Choose a JPG, PNG or WebP up to " + limit + " MB.");
    wait(true);
    report("Preparing photo…");
    try {
      const { image, surfaces, warning } = await upload(file, false, report);
      done(
        {
          image,
          surfaces,
          id: "custom-" + crypto.randomUUID(),
          category: "Living Room",
          name: file.name.slice(0, 80),
        },
        warning,
      );
    } catch (e) {
      report((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="form">
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          read(e.dataTransfer.files[0]);
        }}
      >
        <UploadCloud />
        <strong>Drop a room photo or browse</strong>
        <small>JPG, PNG or WebP · Up to {limit} MB</small>
        <input
          hidden
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => read(e.target.files?.[0])}
        />
      </label>
      <label className="btn outline-btn flex gap-2 items-center justify-center cursor-pointer">
        <Camera /> Use camera
        <input
          hidden
          type="file"
          disabled={busy}
          accept="image/*"
          capture="environment"
          onChange={(e) => read(e.target.files?.[0])}
        />
      </label>
      <p role="status">
        {state ||
          "The local analysis service finds editable surfaces. Review the result before applying a material."}
      </p>
    </div>
  );
}
const rect: Point[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
function added(index: number, panorama = false): Surface {
  return {
    name: surfaceNames[index % surfaceNames.length],
    id: "s" + crypto.randomUUID(),
    width: panorama ? 1500 : 4000,
    height: panorama ? 0 : 2800,
    polygon: [],
    quad: [
      [0.18, 0.18],
      [0.82, 0.18],
      [0.82, 0.82],
      [0.18, 0.82],
    ],
    angle: 0,
    light: 0.65,
  };
}
type Props = {
  initial: Room;
  products: Product[];
  warning?: string;
  admin?: boolean;
  done: (room: Room) => void;
  types?: string[];
};
const tools = ["Draw", "Corners", "Perspective", "Brush", "Eraser"];
export function Editor({
  initial,
  products,
  warning,
  admin,
  done,
  types = roomTypes,
}: Props) {
  const [room, set] = useState<Room>(() =>
    initial.surfaces.length
      ? initial
      : { ...initial, surfaces: [added(0, initial.panorama)] },
  );
  const [history, save] = useState<Room[]>([]),
    [future, ahead] = useState<Room[]>([]);
  const [index, focus] = useState(0),
    [mode, tool] = useState(initial.surfaces.length ? 1 : 0),
    [radius, size] = useState(14),
    [preview, show] = useState(false),
    [sku, choose] = useState(products[0]?.sku);
  const [error, alert] = useState(""),
    [dims, dim] = useState([1024, 683]);
  const ref = useRef<HTMLCanvasElement>(null),
    drag = useRef(-1),
    paint = useRef<HTMLCanvasElement | null>(null);
  const s = room.surfaces[index] ?? room.surfaces[0],
    perspective = mode === 2;
  function record() {
    save((h) => [...h.slice(-35), room]);
    ahead([]);
  }
  function commit(r: Room) {
    record();
    set(r);
  }
  function patch(p: Partial<Surface>, snap = true) {
    if (snap) record();
    set((r) => ({
      ...r,
      surfaces: r.surfaces.map((a) => (a.id === s.id ? { ...a, ...p } : a)),
    }));
  }
  function navigate(forward = false) {
    const list = forward ? future : history;
    if (!list.length) return;
    const r = list.at(-1)!;
    focus(Math.min(index, r.surfaces.length - 1));
    if (forward) {
      save([...history, room]);
      ahead(future.slice(0, -1));
    } else {
      ahead([...future, room]);
      save(history.slice(0, -1));
    }
    set(r);
  }
  useEffect(() => {
    bitmap(room.image).then((img) => {
      const k = Math.min(1, 1500 / Math.max(img.width, img.height));
      dim([Math.round(img.width * k), Math.round(img.height * k)]);
    });
  }, [room.image]);
  const [w, h] = dims;
  function draw(mask: HTMLCanvasElement) {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    if (s.polygon.length >= 3) {
      const data = mask.getContext("2d")!.getImageData(0, 0, w, h);
      for (let i = 0; i < data.data.length; i += 4) {
        data.data[i + 3] = data.data[i] * 0.37;
        data.data[i] = 35;
        data.data[i + 1] = 120;
        data.data[i + 2] = 250;
      }
      ctx.putImageData(data, 0, 0);
    }
    const scale = w / 750;
    if (mode < 3) {
      const pts = perspective ? s.quad : s.polygon;
      ctx.lineWidth = Math.max(2, scale * 2);
      ctx.strokeStyle = perspective ? "#ffcf56" : "#4082ff";
      ctx.beginPath();
      pts.forEach(([x, y]) => ctx.lineTo(x * w, y * h));
      ctx.closePath();
      ctx.stroke();
      for (const [x, y] of pts) {
        ctx.beginPath();
        ctx.arc(x * w, y * h, Math.max(4, 5 * scale), 0, Math.PI * 2);
        ctx.fillStyle = "white";
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  useEffect(() => {
    let active = true;
    paint.current = null;
    if (!preview)
      maskFor(s, w, h)
        .then((mask) => {
          if (active) {
            paint.current = mask;
            draw(mask);
          }
        })
        .catch(() => alert("Mask could not be loaded"));
    return () => {
      active = false;
    };
  }, [s, w, h, preview, mode]);
  function point(e: React.PointerEvent): Point {
    const r = ref.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }
  function stroke(e: React.PointerEvent) {
    const c = paint.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const [x, y] = point(e);
    ctx.beginPath();
    ctx.arc(x * w, y * h, (radius * w) / 750, 0, 7);
    ctx.fillStyle = mode === 3 ? "white" : "black";
    ctx.fill();
    draw(c);
  }
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = point(e);
    if (mode === 0) {
      const pts = [...s.polygon, [x, y] as Point];
      patch({
        polygon: pts,
        mask: undefined,
        pin: [
          pts.reduce((a, p) => a + p[0], 0) / pts.length,
          pts.reduce((a, p) => a + p[1], 0) / pts.length,
        ],
      });
    } else if (mode > 2) {
      drag.current = 0;
      stroke(e);
    } else {
      const pts = perspective ? s.quad : s.polygon;
      const distances = pts.map(([u, v]) =>
        Math.hypot((u - x) * w, (v - y) * h),
      );
      const min = Math.min(...distances);
      if (min < w * 0.07) {
        record();
        drag.current = distances.indexOf(min);
      }
    }
  }
  function move(e: React.PointerEvent) {
    if (drag.current < 0) return;
    if (mode > 2) return stroke(e);
    const k = perspective ? "quad" : "polygon";
    const pts = s[k].slice();
    pts[drag.current] = point(e);
    patch({ [k]: pts }, false);
  }
  function finish() {
    if (drag.current >= 0 && mode > 2 && paint.current)
      patch({ mask: paint.current.toDataURL(), polygon: rect });
    drag.current = -1;
  }
  function accept() {
    try {
      for (const a of room.surfaces) {
        if (a.polygon.length < 3)
          throw Error("Trace at least three points for " + a.name);
        homography(a.quad);
      }
      if (
        room.surfaces.some(
          (s) => s.width <= 0 || (!room.panorama && s.height <= 0),
        )
      )
        throw Error("Set positive dimensions");
      if (!room.name.trim() || !room.category.trim())
        throw Error("Enter a name and category");
      done(room);
    } catch (e) {
      alert((e as Error).message);
    }
  }
  async function map(
    file: File | undefined,
    key: "mask" | "shadow" | "occlusion" | "lighting",
  ) {
    if (!file) return;
    const src = URL.createObjectURL(file);
    try {
      const img = await bitmap(src),
        c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d")!.drawImage(img, 0, 0, w, h);
      patch({
        [key]: c.toDataURL("image/webp", 0.95),
        ...(key === "mask" ? { polygon: rect } : {}),
      });
    } catch {
      alert("Invalid map");
    } finally {
      URL.revokeObjectURL(src);
    }
  }
  function setVP(axis: number, v: number) {
    const vp: Point = [...(s.vp ?? [0.5, 0.3])];
    vp[axis] = v;
    const quad = s.quad.slice();
    for (const i of [0, 1]) {
      const near = quad[3 - i],
        y = quad[i][1];
      if (Math.abs(near[1] - vp[1]) > 0.01)
        quad[i] = [
          vp[0] + ((near[0] - vp[0]) * (y - vp[1])) / (near[1] - vp[1]),
          y,
        ];
    }
    patch({ vp, quad });
  }
  return (
    <div className="editor">
      <div>
        <div className="flex flex-wrap gap-1">
          {[PenTool, MousePointer2, Scan, Brush, Eraser].map((Icon, i) =>
            room.panorama && i === 2 ? null : (
              <Button
                size="sm"
                key={i}
                aria-pressed={i === mode}
                onClick={() => {
                  show(false);
                  tool(i);
                  if (i === 0 && s.polygon.length)
                    patch({ polygon: [], mask: undefined });
                }}
              >
                <Icon />
                {tools[i]}
              </Button>
            ),
          )}
          <Button
            title="Undo edit"
            size="icon"
            disabled={!history.length}
            onClick={() => navigate()}
          >
            <Undo2 />
          </Button>
          <Button
            title="Redo edit"
            size="icon"
            disabled={!future.length}
            onClick={() => navigate(true)}
          >
            <Redo2 />
          </Button>
        </div>
        <p>
          {warning ||
            (s.confidence != null && s.confidence < 0.75
              ? "Low confidence. Check the visible mask and perspective."
              : "")}
        </p>
        <div
          className="edit-stage"
          style={{
            aspectRatio: w + "/" + h,
            width: "min(100%, " + (55 * w) / h + "vh)",
          }}
        >
          {preview ? (
            <Viewport
              room={room}
              products={products}
              design={{
                [s.id]: {
                  ...finishFor(products.find((p) => p.sku === sku)!),
                  ...s.defaults,
                },
              }}
              fit
            />
          ) : (
            <>
              <img
                className="photo"
                src={previewPath(room.image)}
                alt="Scene"
              />
              <canvas
                width={w}
                height={h}
                ref={ref}
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={finish}
                onPointerCancel={finish}
              />
            </>
          )}
        </div>
        {mode > 2 && (
          <label>
            Brush size{" "}
            <input
              type="range"
              min="2"
              max="65"
              value={radius}
              onChange={(e) => size(+e.target.value)}
            />
          </label>
        )}
        <p>
          {
            [
              "Click the surface boundary in order. Draw starts a new outline.",
              "Drag outline points. Use brush and eraser to edit a mask.",
              "Drag the four yellow corners to the limits of a measured rectangle on the surface.",
              "Paint the visible area.",
              "Erase furniture and other foreground objects.",
            ][mode]
          }
        </p>
        {products.length > 0 && (
          <div className="row">
            <select
              className="field"
              value={sku}
              onChange={(e) => choose(e.target.value)}
            >
              {products.map((p) => (
                <option value={p.sku} key={p.sku}>
                  {p.name}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              disabled={s.polygon.length < 3 || (!preview && !sku)}
              onClick={() => show(!preview)}
            >
              {preview ? "Edit" : "Preview"}
            </Button>
          </div>
        )}
      </div>
      <div className="form">
        {admin && (
          <>
            <label>
              Room name
              <input
                value={room.name}
                onChange={(e) => set({ ...room, name: e.target.value })}
              />
            </label>
            <label>
              Category
              <select
                value={room.category}
                onChange={(e) => set({ ...room, category: e.target.value })}
              >
                {Array.from(new Set([...types, room.category])).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="row">
          <select
            className="field"
            value={index}
            onChange={(e) => {
              focus(+e.target.value);
              tool(1);
            }}
          >
            {room.surfaces.map((a, i) => (
              <option value={i} key={a.id}>
                {i + 1}. {a.name}
              </option>
            ))}
          </select>
          <Button
            size="icon"
            title="Add surface"
            onClick={() => {
              focus(room.surfaces.length);
              commit({
                ...room,
                surfaces: [
                  ...room.surfaces,
                  added(room.surfaces.length, room.panorama),
                ],
              });
              tool(0);
              show(false);
            }}
          >
            <Plus />
          </Button>
          <Button
            title="Remove surface"
            size="icon"
            disabled={room.surfaces.length === 1}
            onClick={() => {
              focus(0);
              commit({
                ...room,
                surfaces: room.surfaces.filter((a) => a !== s),
              });
            }}
          >
            <Trash2 />
          </Button>
        </div>
        <label>
          Surface type
          <select
            value={s.name}
            onChange={(e) => patch({ name: e.target.value })}
          >
            {surfaceNames.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <div className="pair">
          {(["width", "height", "angle", "light"] as const).map((k, i) =>
            room.panorama &&
            i === 1 &&
            ["Floor", "Ceiling"].includes(s.name) ? null : (
              <label key={k}>
                {room.panorama && i < 2
                  ? ["Plane distance (mm)", "Wall heading (°)"][i]
                  : [
                      "Width (mm)",
                      "Depth / height (mm)",
                      "Rotation (°)",
                      "Base light",
                    ][i]}
                <input
                  type="number"
                  step={i === 3 ? 0.01 : 1}
                  value={s[k]}
                  onChange={(e) =>
                    patch({
                      [k]: Math.max(
                        room.panorama && i === 1 ? -180 : [1, 1, -360, 0.03][i],
                        Math.min(
                          room.panorama && i === 1
                            ? 180
                            : [100000, 100000, 360, 1.5][i],
                          +e.target.value,
                        ),
                      ),
                    })
                  }
                />
              </label>
            ),
          )}
        </div>
        {perspective && (
          <div className="pair">
            {[0, 1].map((i) => (
              <label key={i}>
                Vanishing {i ? "Y" : "X"}
                <input
                  type="number"
                  step=".01"
                  value={(s.vp ?? [0.5, 0.3])[i]}
                  onChange={(e) => setVP(i, +e.target.value)}
                />
              </label>
            ))}
          </div>
        )}
        {admin && (
          <>
            <label>
              Tile scale
              <input
                type="number"
                min=".1"
                max="5"
                step=".05"
                value={s.defaults?.scale ?? 1}
                onChange={(e) =>
                  patch({
                    defaults: {
                      ...s.defaults,
                      scale: Math.min(5, Math.max(0.1, +e.target.value)),
                    },
                  })
                }
              />
            </label>
            {(["mask", "shadow", "occlusion", "lighting"] as const).map((k) => (
              <label key={k}>
                Import {k} map{" "}
                {k === "occlusion"
                  ? "(white protects objects)"
                  : k === "lighting"
                    ? "(50% gray is neutral)"
                    : ""}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => map(e.target.files?.[0], k)}
                />
                {s[k] && (
                  <Button
                    onClick={(e) => {
                      e.preventDefault();
                      patch({ [k]: undefined });
                    }}
                  >
                    Remove {k} map
                  </Button>
                )}
              </label>
            ))}
            <label className="row">
              Published
              <input
                type="checkbox"
                checked={!!room.published}
                onChange={(e) => set({ ...room, published: e.target.checked })}
              />
            </label>
          </>
        )}
        <small>
          {room.panorama
            ? "Measure from the camera. Heading 0° faces the middle of the image."
            : "Dimensions are estimates until calibrated."}
        </small>
        {error && <p>{error}</p>}
        <Button variant="default" onClick={accept}>
          {admin ? "Save scene" : "Use surfaces"}
        </Button>
      </div>
    </div>
  );
}
