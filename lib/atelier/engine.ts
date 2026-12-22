import { island } from "./island";
import type { Spec } from "./scenes";
import { pattern } from "./tile";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Product } from "../types";
import {
  accepts,
  views,
  type Surface3,
  type Pose,
  type Look,
  type Light,
  type Coat,
} from "./model";

export type Hooks = {
  ready: (s: Surface3[]) => void;
  pick: (id: string, multi: boolean) => void;
  hover: (info: string) => void;
  error: (message: string) => void;
  progress: (n: number) => void;
};
type Part = {
  m: T.Mesh;
  slot: number;
  info: Surface3;
  base: T.Material;
  current?: T.MeshPhysicalMaterial;
  key?: string;
};
export type Engine = ReturnType<typeof mount>;
export function mount(
  canvas: HTMLCanvasElement,
  url: string,
  products: Product[],
  hooks: Hooks,
  disabled: string[],
  spec: Spec,
  editing = false,
) {
  const world = new T.Scene(),
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  // The sun is fixed. Orbiting and tour playback can reuse its depth map.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const gl = renderer.getContext();
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!debug &&
    /SwiftShader|llvmpipe|software renderer/i.test(
      String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)),
    );
  renderer.shadowMap.type = T.PCFShadowMap;
  world.background = new T.Color(0xe7e3dc);
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment(),
    env = pm.fromScene(room, 0.04, 0.1, 100, { size: 64 });
  world.environment = env.texture;
  world.environmentIntensity = 0.48;
  room.dispose();
  pm.dispose();
  const sun = new T.DirectionalLight(),
    sky = new T.HemisphereLight(0xfff8ee, 0xf1d3af),
    warm = new T.PointLight(0xffcb82, 1.8, 4);
  sun.position.set(4, 5, 2.5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -4,
    right: 4,
    top: 4,
    bottom: -4,
    near: 0.1,
    far: 16,
  });
  const shadowSize = software ? 512 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.012;
  warm.position.set(0.5, 1.42, -1.93);
  world.add(sun, sky, warm);
  const perspective = new T.PerspectiveCamera(53, 1, 0.025, 75),
    orthographic = new T.OrthographicCamera(-4, 4, 3, -3, 0.01, 75);
  let cam: T.PerspectiveCamera | T.OrthographicCamera = perspective;
  const orbit = new OrbitControls(cam, canvas);
  orbit.minDistance = 0.36;
  orbit.maxDistance = 12;
  orbit.maxPolarAngle = Math.PI * 0.49;
  orbit.minZoom = 0.45;
  orbit.maxZoom = 9;
  const parts = new Map<string, Part>(),
    byMesh = new Map<T.Object3D, Part[]>(),
    maps = new Map<string, Promise<T.Texture>>(),
    loader = new T.TextureLoader();
  let stopped = false,
    frame = 0,
    root: T.Group | undefined,
    down = [0, 0],
    selected: string[] = [],
    mode = "Auto",
    seq = 0;
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const ctx = shade.getContext("2d")!,
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#281508b0");
  gradient.addColorStop(0.52, "#28150877");
  gradient.addColorStop(1, "#28150800");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowMap = new T.CanvasTexture(shade),
    shadeMat = new T.MeshBasicMaterial({
      transparent: true,
      map: shadowMap,
      depthWrite: false,
      opacity: 0.67,
    });
  const shadows = new T.Group(),
    unit = new T.PlaneGeometry(1, 1);
  world.add(shadows);
  function contact(x: number, z: number, w: number, d: number, y = 0.002) {
    const m = new T.Mesh(unit, shadeMat);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w, d, 1);
    m.position.set(x, y, z);
    shadows.add(m);
  }
  if (spec.source === "kitchen") {
    contact(0.18, 0.22, 4.5, 2.5);
    for (const x of [-0.62, 0.18, 0.98]) contact(x, 1.16, 1.02, 0.76);
    contact(0, -2, 10, 1.3);
    contact(-2.4, -0.7, 1.31, 1.13);
    contact(0.89, 0.28, 0.57, 0.46, 0.962);
  } else if (spec.source === "cove") {
    contact(0, -2, 10, 1.4);
    contact(-1.48, 0.55, 1.86, 1.86);
    for (const [x, z] of [
      [-2.25, 0.155],
      [-1.55, 1.394],
      [-0.64, 0.719],
      [2.201, 0.24],
    ])
      contact(x, z, 1, 1);
  } else if (spec.source === "living") {
    contact(-0.35, -1.47, 4.8, 2.2, 0.035);
    contact(-0.35, 0, 2, 1.53, 0.035);
  } else if (spec.source === "bedroom") contact(-0.83, -0.6, 3.86, 3.44, 0.034);
  const outlines = new T.Group();
  world.add(outlines);
  // Both halves use the very same projection and viewport. Scissor only the
  // second pass, so moving the divider never stretches or re-frames the room.
  let divider = 50,
    editingB = true;
  let reference: ReturnType<typeof makeReference> | undefined;
  let islandTemplate: T.Group | undefined;
  function renderFrame() {
    if (!reference || !root) {
      renderer.render(world, cam);
      return;
    }
    const other = reference;
    const { width, height } = renderer.getSize(new T.Vector2());
    const cut = Math.round((width * divider) / 100);
    const activeOutlines = outlines.visible;
    try {
      // Draw the unedited version first. Only show selection outlines on
      // the side being edited.
      root.visible = sun.visible = outlines.visible = false;
      other.root.visible = other.sun.visible = true;
      const dirty = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.needsUpdate = other.dirty;
      renderer.render(world, cam);
      other.dirty = false;
      renderer.shadowMap.needsUpdate = dirty;
      other.root.visible = other.sun.visible = false;
      root.visible = sun.visible = true;
      outlines.visible = activeOutlines;
      renderer.setScissor(
        editingB ? cut : 0,
        0,
        editingB ? width - cut : cut,
        height,
      );
      renderer.setScissorTest(true);
      renderer.render(world, cam);
    } finally {
      renderer.setScissorTest(false);
      renderer.setScissor(0, 0, width, height);
      root.visible = sun.visible = true;
      outlines.visible = activeOutlines;
      other.root.visible = other.sun.visible = false;
    }
  }
  function draw() {
    if (!stopped && !frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderFrame();
      });
  }
  function resize() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1,
      aspect = w / h;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        { Low: 0.65, Medium: 1, High: 1.5, Ultra: 2 }[mode] ??
          (software ? 0.7 : w < 650 ? 1 : 1.35),
      ),
    );
    renderer.setSize(w, h, false);
    perspective.aspect = aspect;
    perspective.fov =
      spec.source === "cove"
        ? T.MathUtils.clamp(
            T.MathUtils.radToDeg(2 * Math.atan(0.542 / aspect)),
            53,
            91,
          )
        : aspect < 1
          ? 70
          : 53;
    perspective.updateProjectionMatrix();
    const rh = Math.max(3.2, 3.5 / aspect);
    orthographic.top = rh;
    orthographic.bottom = -rh;
    orthographic.right = rh * aspect;
    orthographic.left = -rh * aspect;
    orthographic.updateProjectionMatrix();
    draw();
  }
  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  resize();
  orbit.addEventListener("change", draw);
  function pose(): Pose {
    return {
      eye: cam.position.toArray(),
      target: orbit.target.toArray(),
      ortho: cam === orthographic,
      zoom: cam.zoom,
    };
  }
  function view(p: Pose, animate = true) {
    const start = pose(),
      my = ++seq,
      at = performance.now();
    cam = p.ortho ? orthographic : perspective;
    orbit.object = cam;
    function step() {
      if (my !== seq || stopped) return;
      const t = animate ? Math.min(1, (performance.now() - at) / 440) : 1,
        k = t * t * (3 - 2 * t);
      cam.position
        .fromArray(start.eye)
        .lerp(new T.Vector3().fromArray(p.eye), k);
      orbit.target
        .fromArray(start.target)
        .lerp(new T.Vector3().fromArray(p.target), k);
      cam.zoom = p.zoom || 1;
      cam.updateProjectionMatrix();
      orbit.update();
      draw();
      if (t < 1) requestAnimationFrame(step);
    }
    step();
  }
  view(spec.camera, false);
  function texture(path: string) {
    if (!maps.has(path))
      maps.set(
        path,
        loader.loadAsync(path).catch((e) => {
          maps.delete(path);
          throw e;
        }),
      );
    return maps.get(path)!;
  }
  function release(mat?: T.MeshPhysicalMaterial) {
    if (!mat) return;
    for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.bumpMap])
      t?.dispose();
    mat.dispose();
  }
  function assign(part: Part, mat: T.Material) {
    if (Array.isArray(part.m.material)) part.m.material[part.slot] = mat;
    else part.m.material = mat;
  }
  const pending = new Map<Part, Promise<void>>();
  function apply(part: Part, c: Coat) {
    const key = JSON.stringify(c);
    if (part.key === key) return pending.get(part);
    part.key = key;
    const task = paint(part, c, key).catch((e) => {
      if (part.key === key) part.key = undefined;
      throw e;
    });
    pending.set(part, task);
    return task;
  }
  async function paint(part: Part, c: Coat, key: string) {
    const p = products.find((p) => p.sku === c.sku && accepts(p, part.info));
    if (!p) {
      assign(part, part.base);
      release(part.current);
      part.current = undefined;
      draw();
      return;
    }
    const source = await Promise.all(
      [
        p.textures[0],
        p.normal,
        p.roughness,
        c.pattern ? p.textures[1] : undefined,
      ].map((x) => (x ? texture(x) : null)),
    );
    if (stopped || part.key !== key) return;
    const finish = (c.finish || p.finish).toLowerCase(),
      gloss = /gloss|polish/.test(finish);
    const high = finish === "high gloss",
      glass = /glass|acrylic/i.test(p.material),
      fabric = /fabric/i.test(finish + p.material);
    const material = new T.MeshPhysicalMaterial({
      roughness:
        c.rough ??
        (glass || high
          ? 0.075
          : gloss
            ? 0.18
            : /satin/.test(finish)
              ? 0.41
              : /stone/.test(finish)
                ? 0.51
                : fabric
                  ? 0.92
                  : /woodgrain/.test(finish)
                    ? 0.61
                    : 0.79),
      clearcoat: c.coat ?? (high ? 1 : gloss ? 0.68 : 0.045),
      clearcoatRoughness: gloss ? 0.13 : 0.46,
      metalness: /metal/i.test(finish + p.material) ? 0.75 : 0,
      transmission: glass ? 0.78 : 0,
      ior: glass ? 1.51 : 1.47,
      sheen: fabric ? 0.48 : 0,
      sheenColor: 0xf2e3dc,
    });
    function uv(t: T.Texture, color = false) {
      const a = t.clone();
      a.wrapS = a.wrapT = T.RepeatWrapping;
      a.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
      a.repeat.set(
        1000 / p!.width / (c.scale || 1),
        1000 / p!.height / (c.scale || 1),
      );
      a.rotation = T.MathUtils.degToRad(c.angle || 0);
      a.offset.set(
        (c.offset || 0) + part.m.position.x * a.repeat.x,
        part.m.position.y * a.repeat.y,
      );
      a.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      a.needsUpdate = true;
      return a;
    }
    if (source[0]) material.map = uv(source[0], true);
    if (source[1]) material.normalMap = uv(source[1]);
    if (source[2]) material.roughnessMap = uv(source[2]);
    const bump =
      c.relief ??
      (finish === "textured"
        ? 0.9
        : finish === "woodgrain"
          ? 0.5
          : finish === "stone"
            ? 0.3
            : 0);
    if (source[0] && bump) {
      material.bumpMap = uv(source[0]);
      material.bumpScale = bump * 0.008;
    }
    if (c.pattern && material.map) {
      const alt = source[3] ? uv(source[3], true) : material.map;
      if (alt !== material.map)
        material.addEventListener("dispose", () => alt.dispose());
      pattern(material, c, p, alt);
    }
    assign(part, material);
    release(part.current);
    part.current = material;
    draw();
  }
  let resizeIsland: ReturnType<typeof island> | undefined;
  const movable = new T.Group();
  world.add(movable);
  async function look(data: Look) {
    renderer.shadowMap.needsUpdate = true;
    if (resizeIsland) {
      const changed = resizeIsland(data.island_top);
      if (changed) {
        for (const [id, area] of Object.entries(changed)) {
          const part = parts.get(id);
          if (part) {
            part.info.area = area;
            part.info.dims = new T.Box3()
              .setFromObject(part.m)
              .getSize(new T.Vector3())
              .toArray();
          }
        }
        highlight(selected);
        draw();
      }
    }
    if (movable.children.length) {
      const item = data.table_top;
      movable.position.x = -0.35 + (item?.move || 0);
      movable.rotation.y = T.MathUtils.degToRad(item?.turn || 0);
      movable.visible = !item?.hide;
      movable.updateMatrixWorld(true);
      draw();
    }
    await Promise.all(
      [...parts.values()].map((p) =>
        apply(
          p,
          data[p.info.id] || spec.surface[p.info.id] || { sku: p.info.sku },
        ),
      ),
    );
    draw();
  }
  function makeReference() {
    const copy = (islandTemplate ?? root!).clone();
    const copiedParts: Part[] = [];
    const mirror = new Map<T.Object3D, T.Object3D>();
    function pair(a: T.Object3D, b: T.Object3D) {
      mirror.set(a, b);
      if (b instanceof T.Mesh && Array.isArray(b.material))
        b.material = [...b.material];
      a.children.forEach((child, i) => pair(child, b.children[i]));
    }
    pair(root!, copy);
    for (const { m, slot, base, info } of parts.values()) {
      const part = { m: mirror.get(m) as T.Mesh, slot, base, info };
      assign(part, base);
      copiedParts.push(part);
    }
    const light = sun.clone();
    copy.visible = light.visible = false;
    world.add(copy, light);
    return {
      root: copy,
      sun: light,
      dirty: true,
      parts: copiedParts,
      table: mirror.get(movable),
      resize: islandTemplate ? island(copy) : undefined,
    };
  }
  function endComparison() {
    if (!reference) return;
    const other = reference;
    reference = undefined;
    world.remove(other.root, other.sun);
    other.sun.shadow.dispose();
    // Static geometry, authored materials and source maps belong to the main scene.
    other.root.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.userData.generated)
        obj.geometry.dispose();
    });
    for (const part of other.parts) {
      part.key = undefined;
      pending.delete(part);
      release(part.current);
    }
    draw();
  }
  async function compare(data: Look, editRight: boolean) {
    if (!root || stopped) return;
    editingB = editRight;
    const other = (reference ??= makeReference());
    other.dirty = true;
    other.resize?.(data.island_top);
    if (other.table) {
      const settings = data.table_top;
      other.table.position.x = -0.35 + (settings?.move || 0);
      other.table.rotation.y = T.MathUtils.degToRad(settings?.turn || 0);
      other.table.visible = !settings?.hide;
      other.table.updateMatrixWorld(true);
    }
    await Promise.all(
      other.parts.map((part) =>
        apply(
          part,
          data[part.info.id] ??
            spec.surface[part.info.id] ?? { sku: part.info.sku },
        ),
      ),
    );
    draw();
  }
  function highlight(ids: string[], hover?: string) {
    selected = ids;
    for (const o of [...outlines.children] as T.Box3Helper[]) {
      outlines.remove(o);
      o.dispose();
    }
    for (const id of new Set([...ids, hover || ""])) {
      const part = parts.get(id);
      if (!part) continue;
      if (!part.m.visible || !part.m.parent?.visible) continue;
      const h = new T.Box3Helper(
        new T.Box3().setFromObject(part.m).expandByScalar(0.002),
        id === hover ? 0xffbe41 : 0x2877ff,
      );
      outlines.add(h);
    }
    draw();
  }
  const ray = new T.Raycaster();
  function hit(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - b.left)) / b.width - 1,
        1 - (2 * (e.clientY - b.top)) / b.height,
      ),
      cam,
    );
    const h =
      root &&
      ray
        .intersectObject(root, true)
        .find((h) => h.object.visible && h.object.parent?.visible);
    if (!h) return;
    const handle = h.object.userData.handleFor;
    const part = handle
      ? parts.get(handle)
      : byMesh
          .get(h.object)
          ?.find((a) => a.slot === (h.face?.materialIndex || 0));
    if (part && (!part.m.visible || !byMesh.has(part.m))) return;
    return { part, point: h.point };
  }
  function start(e: PointerEvent) {
    ++seq;
    down = [e.clientX, e.clientY];
  }
  let measure: ((v: string) => void) | undefined,
    first: T.Vector3 | undefined,
    unitScale = 1;
  let lastHover = "";
  function hover(e?: PointerEvent) {
    if (e?.buttons || e?.pointerType === "touch") return;
    const s = e && hit(e)?.part?.info,
      id = s?.id || "";
    if (lastHover === id) return;
    lastHover = id;
    canvas.style.cursor = id ? "pointer" : "grab";
    highlight(selected, id);
    hooks.hover(s ? s.title + " · " + s.tag : "");
  }
  function up(e: PointerEvent) {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const result = hit(e);
    if (measure && result) {
      if (!first) {
        first = result.point;
        measure("Choose the second point");
      } else {
        const d = result.point.clone().sub(first);
        measure(
          "Distance " +
            (d.length() * unitScale).toFixed(2) +
            " · horizontal " +
            (Math.hypot(d.x, d.z) * unitScale).toFixed(2) +
            " · vertical " +
            (Math.abs(d.y) * unitScale).toFixed(2),
        );
        first = undefined;
      }
      return;
    }
    const s = result?.part?.info;
    if (s) hooks.pick(s.id, e.shiftKey || e.ctrlKey);
  }
  function lost(e: Event) {
    e.preventDefault();
    hooks.error("Graphics interrupted. Reload to restore 3D.");
  }
  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", hover);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("webglcontextlost", lost);
  function leave() {
    hover();
  }
  function releaseScene(obj: T.Group) {
    obj.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        for (const a of [m.material].flat()) {
          for (const t of Object.values(a))
            if (t instanceof T.Texture) t.dispose();
          a.dispose();
        }
      }
    });
  }
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
    url,
    (g) => {
      if (stopped) {
        releaseScene(g.scene);
        return;
      }
      root = g.scene;
      renderer.shadowMap.needsUpdate = true;
      world.add(root);
      if (
        spec.source === "kitchen" &&
        !editing &&
        !disabled.includes("parametric3d")
      )
        resizeIsland = island(root);
      if (spec.source === "living") {
        movable.position.set(-0.35, 0, 0.015);
        movable.updateMatrixWorld();
        for (const m of [...root.children])
          if (
            m.name.startsWith("table_") ||
            (m.position.z > -0.42 &&
              m.position.z < 0.45 &&
              m.position.y > 0.5 &&
              m.position.y < 1.23 &&
              Math.abs(m.position.x) < 1.17)
          )
            movable.attach(m);
        root.add(movable);
      }
      root.traverse((m) => {
        if (!(m instanceof T.Mesh)) return;
        m.castShadow = m.name !== "sky" && m.name !== "soffit";
        m.receiveShadow = true;
        if (m.name === "sky" || m.name === "underlight") {
          m.material = m.material.clone();
          m.material.emissive.set(m.name === "sky" ? 0xfffaff : 0xffd899);
          m.material.emissiveIntensity = 2;
        }
        const { tag, group, sku, area } = m.userData;
        if (
          !tag &&
          !(editing && spec.source.startsWith("file_")) &&
          !Object.keys(spec.surface).length
        )
          return;
        const dims = new T.Box3()
          .setFromObject(m)
          .getSize(new T.Vector3())
          .toArray();
        const slots = [m.material].flat();
        slots.forEach((base: T.Material, slot: number) => {
          const id = m.name + (slots.length > 1 ? "_" + slot : "");
          const map = spec.surface[id];
          if (map?.hidden) m.visible = false;
          if (!tag && !map && editing && !spec.source.startsWith("file_"))
            return;
          if (
            !editing &&
            ((!tag && !map) ||
              map?.hidden ||
              disabled.includes((map?.tag || tag || "").toLowerCase()))
          )
            return;
          const info = {
            id,
            title:
              map?.title ||
              id.replaceAll("_", " ").replace(/\b\w/g, (x) => x.toUpperCase()),
            tag: map?.tag || tag || "Wall",
            group: map?.group || group || "Unassigned",
            sku: map?.sku ?? sku ?? "",
            area: map?.area ?? area ?? 0,
            dims,
          };
          const part = { m, slot, base, info };
          parts.set(id, part);
          if (map?.locked && !editing) return;
          byMesh.set(m, [...(byMesh.get(m) || []), part]);
        });
      });
      const editable = [...parts.values()]
        .filter((a) => editing || !spec.surface[a.info.id]?.locked)
        .map((a) => a.info);
      if (!editable.length && !editing) {
        hooks.error("No editable surfaces are available for this model.");
        return;
      }
      // Keep the authored positions before any parametric island rebuild.
      if (resizeIsland) islandTemplate = root.clone();
      hooks.ready(editable);
      draw();
    },
    (e) => hooks.progress(e.total ? Math.round((e.loaded * 100) / e.total) : 0),
    () => hooks.error("Unable to load this room."),
  );
  function walk(forward: number, turn: number) {
    const direction = new T.Vector3();
    cam.getWorldDirection(direction);
    direction.y = 0;
    direction.normalize().applyAxisAngle(new T.Vector3(0, 1, 0), turn);
    const eye = cam.position.clone().addScaledVector(direction, forward);
    eye.x = T.MathUtils.clamp(eye.x, -2.68, 2.68);
    eye.z = T.MathUtils.clamp(eye.z, -1.52, 2.35);
    eye.y = 1.57;
    if (
      spec.source === "kitchen" &&
      eye.x > -1.83 &&
      eye.x < 2.22 &&
      eye.z > -0.58 &&
      eye.z < 1.52
    )
      eye.z = cam.position.z >= 1.52 ? 1.52 : -0.58;
    view(
      {
        eye: eye.toArray(),
        target: eye
          .clone()
          .addScaledVector(direction, 1.6)
          .setY(1.44)
          .toArray(),
      },
      false,
    );
  }
  function visibility(id: string, value: boolean) {
    renderer.shadowMap.needsUpdate = true;
    const part = parts.get(id);
    if (part) part.m.visible = value;
    draw();
  }
  function dispose() {
    stopped = true;
    endComparison();
    cancelAnimationFrame(frame);
    watch.disconnect();
    orbit.dispose();
    canvas.removeEventListener("pointerdown", start);
    canvas.removeEventListener("pointermove", hover);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("webglcontextlost", lost);
    highlight([]);
    for (const p of parts.values()) {
      assign(p, p.base);
      release(p.current);
    }
    if (root) releaseScene(root);
    for (const p of maps.values()) p.then((t) => t.dispose()).catch(() => {});
    unit.dispose();
    shadeMat.dispose();
    shadowMap.dispose();
    env.dispose();
    sun.shadow.dispose();
    renderer.dispose();
  }
  function capture(
    width: number,
    format = "png",
    mark = "",
    includeComparison = false,
  ) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      r = renderer.getPixelRatio();
    width = Math.min(
      Math.max(1, width),
      Math.floor((4096 * w) / h),
      renderer.capabilities.maxTextureSize,
    );
    try {
      outlines.visible = false;
      renderer.setPixelRatio(1);
      renderer.setSize(width, Math.round((width * h) / w), false);
      if (includeComparison && reference) renderFrame();
      else renderer.render(world, cam);
      const copy = document.createElement("canvas");
      copy.width = canvas.width;
      copy.height = canvas.height;
      const c = copy.getContext("2d")!;
      c.drawImage(canvas, 0, 0);
      if (includeComparison && reference) {
        const x = Math.round((copy.width * divider) / 100),
          line = Math.max(1, Math.round(copy.width / 700));
        c.fillStyle = "#fff";
        c.fillRect(x - line / 2, 0, line, copy.height);
      }
      if (mark) {
        c.font = "bold " + Math.round(width * 0.024) + "px sans-serif";
        c.fillStyle = "white";
        c.shadowBlur = 6;
        c.shadowColor = "black";
        c.fillText(mark, width * 0.035, copy.height - width * 0.035);
      }
      return copy.toDataURL("image/" + format, 0.94);
    } finally {
      outlines.visible = true;
      renderer.setPixelRatio(r);
      renderer.setSize(w, h, false);
      draw();
    }
  }
  function remap(data: Spec["surface"]) {
    renderer.shadowMap.needsUpdate = true;
    for (const [id, p] of parts) {
      const map = data[id];
      if (map) {
        p.info.tag = map.tag;
        p.m.visible = !map.hidden;
        p.key = undefined;
      }
    }
    draw();
  }
  return {
    dispose,
    compare,
    endComparison,
    divider: () => divider,
    split: (percent: number) => {
      divider = T.MathUtils.clamp(percent, 0, 100);
      draw();
    },
    walk,
    remap,
    visibility,
    look,
    highlight,
    view,
    pose,
    capture,
    measure: (cb?: typeof measure, unit = 1) => {
      measure = cb;
      first = undefined;
      unitScale = unit;
    },
    zoom: (factor: number) => {
      if (cam === orthographic) {
        cam.zoom = T.MathUtils.clamp(cam.zoom * factor, 0.45, 9);
        cam.updateProjectionMatrix();
      } else
        cam.position.sub(orbit.target).divideScalar(factor).add(orbit.target);
      orbit.update();
      draw();
    },
    quality: (q: string) => {
      mode = q;
      resize();
    },
    light: (l: Light) => {
      sky.intensity = l.ambient;
      sun.intensity = l.intensity;
      sun.color.set(l.tint);
      if (reference) {
        reference.sun.color.copy(sun.color);
        reference.sun.intensity = sun.intensity;
      }
      renderer.toneMappingExposure = l.exposure;
      draw();
    },
  };
}
