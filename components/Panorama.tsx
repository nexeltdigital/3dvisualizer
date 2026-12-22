"use client";
import * as T from "three";
import { useEffect, useRef, useState } from "react";
import { Maximize, Plus, Minus, ImagePlus, ScanLine } from "lucide-react";
import { Editor } from "./Editor";
import { Dialog } from "./ui/dialog";
import { Button } from "./ui/button";
import { Engine, bitmap } from "@/lib/renderer";
import {
  type Room,
  type Design,
  type Product,
  type Config,
  finishFor,
  compatible,
} from "@/lib/types";

function sphere(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(75, 1, 0.01, 10);
  const geometry = new T.SphereGeometry(2, 96, 64).scale(-1, 1, 1);
  const material = new T.MeshBasicMaterial();
  scene.add(new T.Mesh(geometry, material));
  const layer = document.createElement("canvas"),
    engine = new Engine(layer);
  const composite = document.createElement("canvas");
  composite.height = 0;
  const map = new T.CanvasTexture(composite);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  material.map = map;
  let yaw = 0,
    pitch = 0,
    dragging = false,
    prev = [0, 0],
    dead = false;
  const draw = () => {
    if (dead || !composite.height) return;
    camera.lookAt(
      Math.cos(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.sin(yaw) * Math.cos(pitch),
    );
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  const resize = new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect;
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    draw();
  });
  resize.observe(canvas);
  const zoom = (delta: number) => {
    camera.fov = T.MathUtils.clamp(camera.fov + delta, 30, 100);
    draw();
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.sign(e.deltaY) * 4);
  };
  canvas.onpointerdown = (e) => {
    dragging = true;
    prev = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!dragging) return;
    yaw -= (e.clientX - prev[0]) * 0.004;
    pitch = T.MathUtils.clamp(
      pitch + (e.clientY - prev[1]) * 0.004,
      -1.56,
      1.56,
    );
    prev = [e.clientX, e.clientY];
    draw();
  };
  canvas.onlostpointercapture = () => {
    dragging = false;
  };
  return {
    zoom,
    update: async (room: Room, design: Design, products: Product[]) => {
      const im = await engine.render(room, design, products, 4096);
      if (dead || !im) return;
      if (composite.width !== layer.width || composite.height !== layer.height) {
        // WebGL storage is immutable once allocated. Release the previous size.
        map.dispose();
        composite.width = layer.width;
        composite.height = layer.height;
      }
      const ctx = composite.getContext("2d")!;
      ctx.drawImage(im, 0, 0, layer.width, layer.height);
      ctx.drawImage(layer, 0, 0);
      map.needsUpdate = true;
      draw();
    },
    dispose: () => {
      dead = true;
      resize.disconnect();
      engine.dispose();
      geometry.dispose();
      material.dispose();
      map.dispose();
      renderer.dispose();
      canvas.onwheel =
        canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onlostpointercapture =
          null;
    },
  };
}

export default function Panorama({
  products,
  config,
}: {
  products: Product[];
  config: Config;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    viewer = useRef<ReturnType<typeof sphere> | null>(null);
  const [room, set] = useState<Room>(),
    [error, tell] = useState(""),
    [editing, edit] = useState(false),
    [active, select] = useState(""),
    [design, apply] = useState<Design>({});
  const surface = room?.surfaces.find((a) => a.id === active);
  useEffect(() => {
    try {
      viewer.current = sphere(canvas.current!);
    } catch {
      tell("WebGL 2 is required.");
    }
    return () => viewer.current?.dispose();
  }, []);
  useEffect(() => {
    if (room)
      viewer.current
        ?.update(room, design, products)
        .catch(() => tell("Unable to render panorama."));
  }, [room, design, products]);
  async function pick(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/webp", "image/png"].includes(file.type) ||
      file.size > config.uploadMB * 1048576
    )
      return tell("Use a JPG, PNG or WebP up to " + config.uploadMB + " MB.");
    const url = URL.createObjectURL(file);
    try {
      const img = await bitmap(url);
      if (img.naturalWidth !== img.naturalHeight * 2)
        throw Error("Expected a full 2:1 equirectangular panorama.");
      const c = document.createElement("canvas");
      c.width = Math.min(4096, img.width);
      c.height = c.width / 2;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      set({
        name: file.name,
        category: "Panorama",
        id: "pano",
        panorama: true,
        image: c.toDataURL("image/jpeg", 0.96),
        surfaces: [],
      });
      tell("");
      apply({});
      select("");
    } catch (e) {
      tell((e as Error).message);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return (
    <main className="studio">
      <header className="flex flex-wrap gap-2 items-center p-3">
        <a href="/visualizer">{config.brand}</a>
        <strong>360°</strong>
        <div className="spacer" />
        <label className="btn primary inline-flex items-center gap-2 cursor-pointer">
          <ImagePlus />
          Open panorama
          <input
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
        {room && (
          <Button onClick={() => edit(true)}>
            <ScanLine />
            Edit surfaces
          </Button>
        )}
      </header>
      <div className="scene">
        <canvas className="h-full w-full cursor-grab touch-none" ref={canvas} />
        {!room && (
          <section className="absolute inset-0 grid place-content-center text-center bg-slate-100 p-5">
            <h1>Explore a 360° room</h1>
            <p>
              Open a level, full-sphere equirectangular image with a 2:1 aspect
              ratio.
              <br />
              Drag to look around. Trace visible surfaces to replace their
              finishes.
            </p>
          </section>
        )}
        {error && <div className="notice">{error}</div>}
        {room && (
          <div className="controls">
            <Button title="Zoom out" onClick={() => viewer.current?.zoom(8)}>
              <Minus />
            </Button>
            <Button title="Zoom in" onClick={() => viewer.current?.zoom(-8)}>
              <Plus />
            </Button>
            <Button
              title="Full screen"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen?.()
              }
            >
              <Maximize />
            </Button>
          </div>
        )}
      </div>
      {surface && (
        <div className="pair p-4">
          <select
            className="field"
            value={active}
            onChange={(e) => select(e.target.value)}
          >
            {room!.surfaces.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            className="field"
            value={design[active]?.sku ?? ""}
            onChange={(e) => {
              const p = products.find((p) => p.sku === e.target.value);
              const next = { ...design };
              if (p) next[active] = finishFor(p);
              else delete next[active];
              apply(next);
            }}
          >
            <option value="">Original surface</option>
            {products
              .filter((p) => compatible(p, surface))
              .map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.name}
                </option>
              ))}
          </select>
        </div>
      )}
      {room && editing && (
        <Dialog wide title="Panorama surfaces" onClose={() => edit(false)}>
          <Editor
            initial={room}
            products={products}
            done={(r) => {
              set(r);
              select(r.surfaces[0].id);
              edit(false);
            }}
          />
        </Dialog>
      )}
    </main>
  );
}