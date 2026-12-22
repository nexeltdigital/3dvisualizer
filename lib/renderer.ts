import { imagePath } from "./permissions";
import * as T from "three";
import { homography } from "./projection";
import {
  patterns,
  type Design,
  type Product,
  type Room,
  type Surface,
} from "./types";
import { fragmentShader, vertexShader } from "./shader";

export function previewPath(src: string) {
  if (typeof location === "undefined") return src;
  const selected = location.pathname.match(
    /^\/super-admin\/customers\/([a-z0-9-]+)\/?$/,
  );
  return selected ? imagePath(src, selected[1]) : src;
}
export async function bitmap(src: string) {
  const im = new Image();
  im.src = previewPath(src);
  await im.decode();
  return im;
}
export async function maskFor(s: Surface, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  s.polygon.forEach(([x, y]) => ctx.lineTo(x * w, y * h));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = "white";
  if (s.mask) ctx.drawImage(await bitmap(s.mask), 0, 0, w, h);
  else ctx.fillRect(0, 0, w, h);
  ctx.restore();
  if (s.occlusion) {
    const cover = await bitmap(s.occlusion);
    const pixels = ctx.getImageData(0, 0, w, h);
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(cover, 0, 0, w, h);
    const block = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < block.length; i += 4) {
      const v = pixels.data[i] * (1 - block[i] / 255);
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return c;
}
export class Engine {
  private renderer: T.WebGLRenderer;
  private mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  private camera = new T.Camera();
  private cache = new Map<string, Promise<T.Texture>>();
  masks = new Map<string, HTMLCanvasElement>();
  private version = 0;
  private destroyed = false;
  private current?: Room;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0, 0);
    this.mesh.frustumCulled = false;
  }
  private texture(key: string, img?: HTMLCanvasElement) {
    let t = this.cache.get(key);
    if (!t) {
      t = (async () => {
        const map = new T.Texture(img ?? (await bitmap(key)));
        map.flipY = false;
        map.needsUpdate = true;
        map.anisotropy = 4;
        return map;
      })();
      this.cache.set(key, t);
      t.catch(() => this.cache.delete(key));
    }
    return t;
  }
  pick(x: number, y: number) {
    for (const [id, c] of this.masks)
      if (
        c.getContext("2d")!.getImageData(x * c.width, y * c.height, 1, 1)
          .data[0] > 128
      )
        return id;
  }
  async render(room: Room, design: Design, products: Product[], limit = 2000) {
    const token = ++this.version;
    if (this.current !== room) {
      this.clear();
      this.current = room;
    }
    const photo = await this.texture(room.image);
    if (token !== this.version) return;
    const img = photo.image as HTMLImageElement;
    const w = img.naturalWidth,
      h = img.naturalHeight,
      k = Math.min(1, limit / Math.max(w, h));
    const passes = await Promise.all(
      room.surfaces.map(async (s) => {
        const mask = this.masks.get(s.id) ?? (await maskFor(s, w, h));
        if (token !== this.version) return;
        this.masks.set(s.id, mask);
        const f = design[s.id],
          p = products.find((p) => p.sku === f?.sku);
        if (!f || !p) return;
        const [clipMap, albedo, variant, shadowMap] = await Promise.all([
          this.texture("mask:" + s.id, mask),
          this.texture(p.textures[0]),
          this.texture(p.textures[1] ?? p.textures[0]),
          s.shadow ? this.texture(s.shadow) : photo,
        ]);
        const mat = new T.Matrix3().fromArray(homography(s.quad)).transpose();
        const anchor = f.align === "Center" ? 0.5 : f.align === "End" ? 1 : 0;
        const rgb = new T.Color(f.color).convertLinearToSRGB();
        return {
          mapping: room.panorama
            ? s.name === "Floor"
              ? 1
              : s.name === "Ceiling"
                ? 2
                : 3
            : 0,
          photo,
          clipMap,
          albedo,
          variant,
          shadowMap,
          projection: mat,
          dims: [s.width, s.height],
          tile: [f.width * f.scale, f.height * f.scale],
          angle: ((f.angle + s.angle) * Math.PI) / 180,
          offset: [f.x, f.y],
          anchor: [anchor, anchor],
          pattern: patterns.indexOf(f.pattern),
          varyTiles: f.variation,
          useShadow: !!s.shadow,
          useLighting: !!s.lighting,
          illuminationMap: s.lighting ? await this.texture(s.lighting) : photo,
          grout: f.grout,
          joint: rgb,
          light: s.light,
        };
      }),
    );
    if (this.destroyed || token !== this.version) return;
    this.renderer.setSize(Math.round(w * k), Math.round(h * k), false);
    this.renderer.clear();
    for (const pass of passes)
      if (pass) {
        for (const [key, value] of Object.entries(pass))
          this.mesh.material.uniforms[key] = { value };
        this.mesh.material.uniformsNeedUpdate = true;
        this.renderer.render(this.mesh, this.camera);
      }
    // Composite over the unmodified image only at export. The display uses a native image behind the transparent canvas.
    // Bound GPU memory while retaining all active materials, masks and lighting maps.
    const used = new Set([
      room.image,
      ...room.surfaces.flatMap((s) => {
        const p = products.find((p) => p.sku === design[s.id]?.sku);
        return [
          "mask:" + s.id,
          s.shadow,
          s.lighting,
          ...(p?.textures.slice(0, 2) ?? []),
        ];
      }),
    ]);
    for (const [key, pending] of this.cache) {
      if (this.cache.size <= used.size + 10) break;
      if (!used.has(key)) {
        this.cache.delete(key);
        pending.then(
          (m) => m.dispose(),
          () => {},
        );
      }
    }
    return img;
  }
  private clear() {
    this.cache.forEach((t) =>
      t.then(
        (x) => x.dispose(),
        () => {},
      ),
    );
    this.cache.clear();
    this.masks.clear();
  }
  dispose() {
    this.destroyed = true;
    this.version++;
    this.clear();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.renderer.dispose();
  }
}
export async function flatten(
  room: Room,
  design: Design,
  products: Product[],
  hd = false,
  brand = "",
) {
  const layer = document.createElement("canvas"),
    engine = new Engine(layer);
  try {
    const photo = (await engine.render(room, design, products, Infinity))!;
    const output = document.createElement("canvas");
    const ctx = output.getContext("2d")!;
    const w = photo.naturalWidth,
      h = photo.naturalHeight;
    output.width = hd ? 1920 : w;
    output.height = hd ? 1080 : h;
    const k = hd ? Math.min(1920 / w, 1080 / h) : 1;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, output.width, output.height);
    ctx.translate((output.width - w * k) / 2, (output.height - h * k) / 2);
    ctx.drawImage(photo, 0, 0, w * k, h * k);
    ctx.drawImage(layer, 0, 0, w * k, h * k);
    if (brand) {
      ctx.font = "600 28px Inter, sans-serif";
      ctx.shadowBlur = 6;
      ctx.shadowColor = "black";
      ctx.fillText(brand, 24, h * k - 24);
    }
    return output;
  } finally {
    engine.dispose();
  }
}
