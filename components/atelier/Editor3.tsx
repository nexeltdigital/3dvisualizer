"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Box,
  Camera,
  Copy,
  Save,
  Upload,
  Eye,
  Search,
} from "lucide-react";
import {
  type Spec,
  type Library,
  type Map3,
  modelPath,
} from "@/lib/atelier/scenes";
import { lights, accepts, type Surface3 } from "@/lib/atelier/model";
import type { Engine } from "@/lib/atelier/engine";
import type { Product, Config } from "@/lib/types";
import type { Access } from "@/lib/permissions";
import "./studio.css";

export default function Editor3({
  lib,
  slug,
  current,
  master,
  products,
  config,
  access,
  events,
  versions,
  disabled,
}: {
  lib: Library;
  slug: string;
  current: Spec;
  master: boolean;
  products: Product[];
  config: Config;
  access: Access;
  events: Record<string, number>;
  versions: Spec[];
  disabled: string[];
}) {
  const [draft, change] = useState(current),
    [items, set] = useState<Surface3[]>([]),
    [status, note] = useState("Loading model…"),
    [query, find] = useState(""),
    [selected, select] = useState(""),
    [busy, wait] = useState(false);
  const engine = useRef<Engine | null>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const mode = master ? "master" : "company",
    can = (p: Access["permissions"][number]) => access.permissions.includes(p);
  const path = master
    ? "/super-admin/3d-scenes?company=" + slug + "&room="
    : "/app/" + slug + "/3d-scenes?room=";
  const active = items.find((s) => s.id === selected),
    mapping =
      active &&
      (draft.surface[active.id] || {
        title: active.title,
        tag: active.tag as Map3["tag"],
        group: active.group,
        sku: active.sku,
        area: active.area,
        scale: 1,
        angle: 0,
        hidden: false,
        locked: false,
      });
  const scenes = [
    ...new Map(
      [...lib.published, ...lib.drafts].map((r) => [r.slug, r]),
    ).values(),
  ];
  useEffect(() => {
    let alive = true;
    import("@/lib/atelier/engine")
      .then(({ mount }) => {
        if (!alive) return;
        engine.current = mount(
          canvas.current!,
          modelPath(slug, current, mode),
          products,
          {
            ready: (list) => {
              set(list);
              select(list[0]?.id || "");
              note("");
            },
            pick: select,
            hover: () => {},
            error: note,
            progress: () => {},
          },
          [],
          current,
          true,
        );
      })
      .catch(() => note("WebGL 2 unavailable"));
    return () => {
      alive = false;
      engine.current?.dispose();
    };
  }, [current, mode, products, slug]);
  useEffect(() => {
    const e = engine.current;
    if (!e || !items.length) return;
    e.light(draft.lighting);
    e.highlight([selected]);
    e.remap(draft.surface);
    e.look(draft.surface).catch(() => note("Check product maps"));
  }, [items, draft, selected]);
  function map(changes: Partial<Map3>) {
    if (mapping)
      change({
        ...draft,
        surface: { ...draft.surface, [selected]: { ...mapping, ...changes } },
      });
  }
  async function save(action: string, file?: File) {
    let extra = "";
    if (["duplicate", "upload"].includes(action)) {
      const name = prompt(
        "New scene slug (lowercase letters, digits and hyphens)",
      );
      if (!name) return;
      extra = "&slug=" + encodeURIComponent(name);
    }
    if (
      ["unpublish", "delete"].includes(action) &&
      !confirm(action + " " + draft.title + "?")
    )
      return;
    wait(true);
    try {
      const result = await fetch(
        "/api/atelier/" +
          slug +
          "/manage?edit=" +
          mode +
          "&action=" +
          action +
          extra,
        { method: "POST", body: file || JSON.stringify(draft) },
      );
      const data = await result.json();
      if (!result.ok) throw Error(data.error);
      location.assign(path + (action === "delete" ? "" : data.slug));
    } catch (e) {
      note((e as Error).message);
      wait(false);
    }
  }
  const url = "/v/" + slug + "/3d/" + current.slug;
  return (
    <main className="atelier editor3">
      <header>
        <a
          className="alogo"
          href={
            master ? "/super-admin/3d-scenes" : "/app/" + slug + "/dashboard"
          }
        >
          <ArrowLeft />
          {config.brand}
        </a>{" "}
        <Box />
        <h2>3D scenes</h2>
        <span className="agrow" />
        <a href={url} target="_blank" rel="noreferrer">
          <Eye />
          Preview live
        </a>
        <button disabled={busy} onClick={() => save("draft")}>
          <Save />
          Save draft
        </button>
        {can("publish") && (
          <button
            className="asolid"
            disabled={busy || !items.length}
            onClick={() => save("publish")}
          >
            Publish scene
          </button>
        )}
      </header>
      <div className="astage">
        <aside>
          <h2>Library</h2>
          {scenes.map((r) => (
            <a
              key={r.slug}
              className="ascene"
              aria-current={current.slug === r.slug}
              href={path + r.slug}
            >
              {r.thumbnail && <img width={56} alt="" src={r.thumbnail} />}
              <div>
                {r.title}
                <small>
                  {lib.drafts.some((d) => d.slug === r.slug)
                    ? "Draft"
                    : "Published"}{" "}
                  · v{r.revision} {lib.home === r.slug ? "· Default" : ""}
                </small>
              </div>
            </a>
          ))}
          {can("media") &&
            can("create") &&
            !disabled.includes("upload3d") &&
            !disabled.includes("media") && (
              <label>
                <Upload />
                Upload GLB or GLTF
                <input
                  type="file"
                  disabled={busy}
                  accept=".glb,.gltf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) save("upload", file);
                  }}
                />
                <small>
                  Geometry only, embedded buffer, normals and UVs. No external
                  files.
                </small>
              </label>
            )}
          {can("create") && (
            <button onClick={() => save("duplicate")}>
              <Copy />
              Duplicate scene
            </button>
          )}
          <h2>Objects · {items.length}</h2>
          <label className="asearch">
            <Search />
            <input
              placeholder="Find object"
              value={query}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <div className="ameshes">
            {items
              .filter((m) => m.id.toLowerCase().includes(query.toLowerCase()))
              .map((m) => (
                <button
                  aria-pressed={selected === m.id}
                  key={m.id}
                  onClick={() => select(m.id)}
                >
                  {m.id}
                </button>
              ))}
          </div>
          <details>
            <summary>Usage analytics</summary>
            {Object.entries(events).map(([k, v]) => (
              <p key={k}>
                {k} · {v}
              </p>
            ))}
          </details>
        </aside>
        <section className="aview">
          <canvas
            aria-label="Scene editor"
            data-ready={!!items.length}
            ref={canvas}
          />
          {status && <div className="ahover">{status}</div>}
          <div className="adock">
            <button
              onClick={() =>
                change({ ...draft, camera: engine.current!.pose() })
              }
              disabled={!items.length}
            >
              <Camera />
              Set default view
            </button>
            <button
              disabled={!items.length}
              onClick={() => {
                const title = prompt("Camera preset name");
                if (title)
                  change({
                    ...draft,
                    cameras: [
                      ...draft.cameras,
                      { title, pose: engine.current!.pose() },
                    ],
                  });
              }}
            >
              Add view
            </button>
            <button
              disabled={!items.length}
              onClick={() =>
                change({
                  ...draft,
                  thumbnail: engine.current!.capture(280, "jpeg"),
                })
              }
            >
              Thumbnail
            </button>
          </div>
        </section>
        <aside className="asettings">
          <label>
            Scene name
            <input
              value={draft.title}
              onChange={(e) => change({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            Category
            <input
              value={draft.category}
              onChange={(e) => change({ ...draft, category: e.target.value })}
            />
          </label>
          {!disabled.includes("premium3d") && (
            <label>
              <input
                type="checkbox"
                checked={draft.premium}
                onChange={(e) =>
                  change({ ...draft, premium: e.target.checked })
                }
              />{" "}
              Premium scene
            </label>
          )}
          <label>
            Lighting
            <select
              value={draft.lighting.name}
              onChange={(e) =>
                change({ ...draft, lighting: lights[e.target.value] })
              }
            >
              {Object.keys(lights).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {mapping && active && (
            <>
              <hr />
              <h2>Surface mapping</h2>
              <small>{selected}</small>
              <label>
                Object name
                <input
                  value={mapping.title}
                  onChange={(e) => map({ title: e.target.value })}
                />
              </label>
              <label>
                Application
                <select
                  aria-label="Application"
                  value={mapping.tag}
                  onChange={(e) =>
                    map({ tag: e.target.value as Map3["tag"], sku: "" })
                  }
                >
                  {[
                    "Floor",
                    "Wall",
                    "Cabinet",
                    "Wardrobe",
                    "Countertop",
                    "Kitchen Backsplash",
                    "Ceiling",
                    "Fabric",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Surface group
                <input
                  value={mapping.group}
                  onChange={(e) => map({ group: e.target.value })}
                />
              </label>
              <label>
                Default product
                <select
                  value={mapping.sku}
                  onChange={(e) => map({ sku: e.target.value })}
                >
                  <option value="">Original</option>
                  {products
                    .filter((p) => accepts(p, { ...active, ...mapping }))
                    .map((p) => (
                      <option key={p.sku} value={p.sku}>
                        {p.sku} · {p.name}
                      </option>
                    ))}
                </select>
              </label>
              {(["area", "scale", "angle"] as const).map((k) => (
                <label key={k}>
                  {k === "area" ? "Verified face area (m²)" : k}
                  <input
                    type="number"
                    step="any"
                    value={mapping[k]}
                    onChange={(e) => map({ [k]: +e.target.value })}
                  />
                </label>
              ))}
              <label>
                <input
                  type="checkbox"
                  checked={mapping.hidden}
                  onChange={(e) => map({ hidden: e.target.checked })}
                />{" "}
                Hidden
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={mapping.locked}
                  onChange={(e) => map({ locked: e.target.checked })}
                />{" "}
                Lock editing
              </label>
            </>
          )}
          <details>
            <summary>Versions and views</summary>
            {draft.cameras.map((c, i) => (
              <button key={i} onClick={() => engine.current?.view(c.pose)}>
                {c.title}
              </button>
            ))}
            {versions.map((v) => (
              <button
                key={v.revision}
                onClick={() => {
                  change(v);
                  engine.current?.view(v.camera);
                }}
              >
                Restore revision {v.revision}
              </button>
            ))}
          </details>
          {can("publish") && (
            <>
              <button onClick={() => save("home")}>Set as default</button>
              <button onClick={() => save("unpublish")}>Unpublish</button>
            </>
          )}
          {can("delete") && scenes.length > 1 && (
            <button onClick={() => save("delete")}>Delete scene</button>
          )}
          {!disabled.includes("embed") && (
            <details>
              <summary>Website embed</summary>
              <textarea
                readOnly
                value={
                  '<iframe title="3D Studio" src="' +
                  (typeof window === "undefined" ? "" : location.origin) +
                  "/embed/" +
                  slug +
                  "/3d/" +
                  current.slug +
                  '" width="100%" height="760" allowfullscreen></iframe>'
                }
              />
            </details>
          )}
        </aside>
      </div>
    </main>
  );
}
